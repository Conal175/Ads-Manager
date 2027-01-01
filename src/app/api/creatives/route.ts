import {catalogVersion} from "@/lib/catalog-version";
import { authorizeApi } from "@/lib/auth/server";
import { isDemoMode, demoOnlyError, resolveEffectiveSecrets } from "@/lib/api-utils";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  creatives,
  metaMediaCache,
  metaPosts,
  products,
  syncLogs,
  systemSettings,
} from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { ensureSeeded } from "@/lib/seed";
import { previewDriveInventory, driveFolderAccess } from "@/services/drive-inventory";
import { matchDriveInventory } from "@/lib/drive-inventory";
import { indexByCreative } from "@/lib/creative-index";

export async function GET(req:Request) {
  const denied = await authorizeApi("operator");
  if (denied) return denied;
  try {
    await ensureSeeded();
    const {headers,unchanged}=await catalogVersion('creatives',req);
    if(unchanged)return unchanged;
    const [allCreatives, allProducts, allCache, allPosts] = await Promise.all([
      db.select().from(creatives).orderBy(desc(creatives.createdAt)),
      db.select().from(products),
      db.select().from(metaMediaCache).orderBy(desc(metaMediaCache.uploadedAt)),
      db.select().from(metaPosts).orderBy(desc(metaPosts.createdAt)),
    ]);

    const productMap = new Map(allProducts.map((p) => [p.id, p]));
    const cacheByCreative = indexByCreative(allCache);
    const postsByCreative = indexByCreative(allPosts);

    const enriched = allCreatives.map((c) => ({
      ...c,
      product: productMap.get(c.productId) ?? null,
      mediaCache: cacheByCreative.get(c.id) ?? [],
      posts: postsByCreative.get(c.id) ?? [],
    }));

    return NextResponse.json({
      creatives: enriched,
      mediaCache: allCache,
      posts: allPosts,
      products: allProducts,
    },{headers});
  } catch (err) {
    console.error("GET /api/creatives error:", err);
    return NextResponse.json({ error: "Lỗi tải kho Creative." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const denied = await authorizeApi("operator", true);
  if (denied) return denied;
  try {
    const body = await req.json();

    if (body.action === "drive_folders") {
      const [settings] = await db.select().from(systemSettings).limit(1);
      const secrets = resolveEffectiveSecrets(settings);
      if (!secrets.googleDriveRootFolderId || !secrets.googleServiceAccountJson) return NextResponse.json({error:"Chưa cấu hình Drive."}, {status:400});
      try {
        const list = await driveFolderAccess(secrets.googleServiceAccountJson, secrets.googleDriveRootFolderId);
        const folderType = 'application/vnd.google-apps.folder';
        const products = (await list(secrets.googleDriveRootFolderId)).filter(f => f.mimeType === folderType);
        if (!body.productId) return NextResponse.json({folders: products.map(({id,name}) => ({id,name}))});
        const product = products.find(f => f.id === body.productId);
        if (!product) return NextResponse.json({error:'Thư mục sản phẩm không hợp lệ.'},{status:400});
        const folders = (await list(product.id)).filter(f => f.mimeType === folderType && !!f.name.trim());
        return NextResponse.json({folders: folders.map(({id,name}) => ({id,name}))});
      } catch { return NextResponse.json({error:'Không thể đọc danh sách thư mục Drive.'},{status:502}); }
    }

    if (body.action === "preview_drive") {
      const [settings] = await db.select().from(systemSettings).limit(1);
      const secrets = resolveEffectiveSecrets(settings);
      if (!secrets.googleDriveRootFolderId || !secrets.googleServiceAccountJson) return NextResponse.json({error:"Chưa cấu hình thư mục Drive hoặc Service Account."}, {status:400});
      if (!body.scope || typeof body.scope.productId !== 'string' || typeof body.scope.folderId !== 'string' || !/^[A-Za-z0-9_-]+$/.test(body.scope.productId) || !/^[A-Za-z0-9_-]+$/.test(body.scope.folderId)) return NextResponse.json({error:'Vui lòng chọn thư mục để quét.'},{status:400});
      try {
        const [preview, productRows, creativeRows] = await Promise.all([
          previewDriveInventory(secrets.googleServiceAccountJson, secrets.googleDriveRootFolderId, body.scope),
          db.select({ id: products.id, code: products.code }).from(products),
          db.select({ id: creatives.id, productId: creatives.productId, driveFileId: creatives.driveFileId, creativeCode: creatives.creativeCode }).from(creatives),
        ]);
        const matched = matchDriveInventory(preview.files, productRows, creativeRows);
        return NextResponse.json({...matched, warnings:preview.warnings, message:"Chỉ xem trước metadata, chưa nhập hay thay đổi dữ liệu."}, {headers:{"Cache-Control":"private, no-store"}});
      } catch {
        return NextResponse.json({error:"Không thể đọc đầy đủ thư mục Drive. Kiểm tra quyền, cấu trúc, giới hạn quét và cấu hình Google."}, {status:502});
      }
    }

    await ensureSeeded();

    if (body.action === "sync_drive") {
    if (!isDemoMode()) return demoOnlyError();
      const started = Date.now();
      const [settings] = await db.select().from(systemSettings).limit(1);
      const allProducts = await db.select().from(products);
      const existing = await db.select().from(creatives);

      // Simulate scanning Kho_Ads/[Mã_SP]/[Tháng] and discovering 1 fresh creative if under 14 items
      let newlyAdded = null;
      if (allProducts.length > 0) {
        const targetProd = allProducts[existing.length % allProducts.length];
        const nextIdx =
          existing.filter((c) => c.productId === targetProd.id).length + 1;
        const code = `CR-${targetProd.code}-${String(nextIdx).padStart(2, "0")}`;
        const fileSizeMb = Number((25 + Math.random() * 68).toFixed(1));
        const monthFolder = new Date().toISOString().slice(0, 7);

        const [inserted] = await db
          .insert(creatives)
          .values({
            creativeCode: code,
            productId: targetProd.id,
            driveFileId: `1DriveSynced_${code}_${Date.now().toString().slice(-4)}`,
            driveFolderPath: `Kho_Ads/${targetProd.code}/${monthFolder}`,
            fileName: `${code}_UGC_Hook_Moi_${monthFolder}.mp4`,
            mediaType: "video",
            fileSizeMb,
            durationSec: Math.floor(24 + Math.random() * 32),
            thumbnailUrl: "",
            hookAngle: "UGC mở hộp cận cảnh + test công dụng 5 giây đầu",
            lifecycleStatus: "cho_test",
            sizeWarning: fileSizeMb >= 80,
          })
          .returning();
        newlyAdded = inserted;
      }

      const durationMs = Date.now() - started;
      await db.insert(syncLogs).values({
        jobName: "google_drive",
        status: "success",
        itemsProcessed: existing.length + (newlyAdded ? 1 : 0),
        durationMs,
        rateLimitPct: settings?.metaRateLimitPct ?? 24,
        message: newlyAdded
          ? `Quét Drive hoàn tất: Phát hiện video mới ${newlyAdded.creativeCode} (${newlyAdded.fileSizeMb} MB) trong ${newlyAdded.driveFolderPath}.`
          : "Quét Drive hoàn tất: Không có file mới.",
      });

      return NextResponse.json({
        newlyAdded,
        message: newlyAdded
          ? `Đồng bộ Drive thành công! Đã nạp siêu dữ liệu ${newlyAdded.creativeCode} (0 byte video lưu vào PostgreSQL).`
          : "Đã đồng bộ kho Google Drive.",
      });
    }

    // Manual metadata must identify a real product and file; never stringify missing values.
    if ([body.creativeCode, body.driveFileId, body.fileName].some(value => typeof value !== "string" || !value.trim()) || !Number.isSafeInteger(Number(body.productId)) || Number(body.productId) <= 0) {
      return NextResponse.json({ error: "Mã Creative, sản phẩm, ID file và tên file là bắt buộc." }, { status: 400 });
    }
    const fileSizeMb = body.fileSizeMb == null ? 32 : Number(body.fileSizeMb);
    const durationSec = body.durationSec == null ? 30 : Number(body.durationSec);
    if (!Number.isFinite(fileSizeMb) || fileSizeMb < 0 || !Number.isSafeInteger(durationSec) || durationSec < 0) return NextResponse.json({ error: "Kích thước hoặc thời lượng không hợp lệ." }, { status: 400 });
    const [inserted] = await db
      .insert(creatives)
      .values({
        creativeCode: String(body.creativeCode).trim().toUpperCase(),
        productId: Number(body.productId),
        driveFileId: String(body.driveFileId).trim(),
        driveFolderPath: String(
          body.driveFolderPath || `Kho_Ads/SP01/${new Date().toISOString().slice(0, 7)}`
        ),
        fileName: String(body.fileName).trim(),
        mediaType: body.mediaType === "image" ? "image" : "video",
        fileSizeMb,
        durationSec,
        thumbnailUrl: String(body.thumbnailUrl || ""),
        hookAngle: String(body.hookAngle || ""),
        lifecycleStatus: String(body.lifecycleStatus || "cho_test"),
        sizeWarning: fileSizeMb >= 80,
      })
      .returning();

    return NextResponse.json({ creative: inserted });
  } catch (err) {
    console.error("POST /api/creatives error:", err);
    return NextResponse.json(
      { error: "Không thể đồng bộ hoặc thêm Creative (kiểm tra trùng mã Creative)." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const denied = await authorizeApi("operator", true);
  if (denied) return denied;
  try {
    await ensureSeeded();
    const body = await req.json();
    const { id, lifecycleStatus, hookAngle } = body;
    if (!id) {
      return NextResponse.json({ error: "Thiếu ID Creative." }, { status: 400 });
    }

    const updateData: Partial<typeof creatives.$inferInsert> = {};
    if (typeof lifecycleStatus === "string") updateData.lifecycleStatus = lifecycleStatus;
    if (typeof hookAngle === "string") updateData.hookAngle = hookAngle;

    const [updated] = await db
      .update(creatives)
      .set(updateData)
      .where(eq(creatives.id, Number(id)))
      .returning();

    return NextResponse.json({ creative: updated });
  } catch (err) {
    console.error("PATCH /api/creatives error:", err);
    return NextResponse.json({ error: "Lỗi cập nhật Creative." }, { status: 500 });
  }
}

