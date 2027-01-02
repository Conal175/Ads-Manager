import type {DriveEntry,DriveMediaPreview} from './drive-inventory';
const folderType='application/vnd.google-apps.folder';
const valid=(v:string)=>/^[A-Za-z0-9_-]{1,256}$/.test(v);
/** Fanpage-only scope; the selected two levels must be actual descendants of the configured root. */
export async function collectPageDriveInventory(root:string,listChildren:(id:string)=>Promise<DriveEntry[]>,scope:{productId:string;folderId:string}){
 if(!valid(root)||!valid(scope.productId)||!valid(scope.folderId))throw Error('Invalid folder');
 let calls=0,count=0;const list=async(id:string)=>{if(++calls>60)throw Error('Inventory limit');const items=await listChildren(id);count+=items.length;if(count>3000)throw Error('Inventory limit');return items;};
 let start:string,path:string;
 if(scope.productId===root&&scope.folderId===root){start=root;path='Thư mục gốc';}
 else{
  const product=(await list(root)).filter(x=>x.id===scope.productId&&x.mimeType===folderType);if(product.length!==1)throw Error('Invalid parent');
  if(scope.folderId===scope.productId){start=product[0].id;path=product[0].name;}
  else{const child=(await list(product[0].id)).filter(x=>x.id===scope.folderId&&x.mimeType===folderType);if(child.length!==1)throw Error('Invalid folder');start=child[0].id;path=`${product[0].name}/${child[0].name}`;}
 }
 const pending=[{id:start,path}],seen=new Set<string>(),files:DriveMediaPreview[]=[];const warnings:string[]=[];
 while(pending.length){const current=pending.pop()!;if(seen.has(current.id))throw Error('Repeated folder');seen.add(current.id);
  for(const file of await list(current.id)){if(!valid(file.id))throw Error('Invalid file');
   if(file.mimeType===folderType){pending.push({id:file.id,path:`${current.path}/${file.name}`});continue;}
   if(!file.mimeType.startsWith('image/')&&!file.mimeType.startsWith('video/'))continue;
   files.push({id:file.id,name:file.name,mimeType:file.mimeType,sizeBytes:file.size??null,modifiedTime:file.modifiedTime??null,durationMillis:file.videoMediaMetadata?.durationMillis??null,productCode:'',month:'',path:current.path});
  }
 }
 return {files,warnings};
}
