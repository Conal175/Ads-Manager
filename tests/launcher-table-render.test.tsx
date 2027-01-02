import {test} from 'node:test';import assert from 'node:assert/strict';import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import {emptyLauncherSettings} from '../src/lib/launcher-settings';
import {LauncherFormSection,type LauncherBuilderFormProps} from '../src/components/launcher/LauncherFormSection';
const noop=()=>{};
const base:LauncherBuilderFormProps={flowType:'flow1_drive',onChangeFlowType:noop,productsList:[],productCode:'',onChangeProductCode:noop,objective:'MESSAGES',onChangeObjective:noop,dailyBudget:0,onChangeDailyBudget:noop,adAccounts:[],adAccountMetaId:'123',onChangeAdAccountMetaId:noop,multiAccountIds:[],onToggleMultiAccount:noop,fanpages:[],pageMetaId:'',onChangePageMetaId:noop,ctaType:'SEND_MESSAGE',onChangeCtaType:noop,postsList:[],effectiveObjectStoryId:'',onChangeEffectiveObjectStoryId:noop,creativesList:[],creativeId:'',onChangeCreativeId:noop,copyVersion:'A',onChangeCopyVersion:noop,headline:'',onChangeHeadline:noop,primaryText:'',onChangePrimaryText:noop,targetPresets:[],selectedTargetCodes:[],onToggleTargetPreset:noop,messagePresets:[],messagePresetCode:'',onChangeMessagePresetCode:noop,sourcesPanel:<div>NGUỒN META</div>,campaignMode:'',campaignId:'',onChangeCampaignMode:noop,onChangeCampaignId:noop,campaignLookupPanel:<div>TRA CHIẾN DỊCH</div>};
function render(p:Partial<LauncherBuilderFormProps>={}){return renderToStaticMarkup(<LauncherFormSection {...base} {...p}/>);}
test('tables are labelled and collapse into stacked rows on mobile',()=>{const html=render();for(const text of ['Chiến dịch','Nhóm quảng cáo','Quảng cáo','NGUỒN META'])assert(html.includes(text),text);assert.equal((html.match(/<table/g)||[]).length,5);assert(html.includes('scope="row"'));assert(html.includes('sm:table-row'));assert.equal((html.match(/bg-blue-600/g)||[]).length,5);assert(!html.includes('bg-violet-50'));});
test('each source shows only its own content controls',()=>{const drive=render();assert(drive.includes('id="draft-video"'));assert(drive.includes('id="draft-text"'));assert(!drive.includes('id="draft-post"'));const post=render({flowType:'flow2_post_id'});assert(post.includes('id="draft-post"'));assert(!post.includes('id="draft-video"'));assert(!post.includes('id="draft-text"'));assert(!post.includes('id="draft-message"'));const video=render({flowType:'flow3_video_id',objective:'TRAFFIC'});assert(video.includes('id="draft-video"'));assert(video.includes('id="draft-text"'));assert(!video.includes('id="draft-message"'));assert(!video.includes('id="draft-post"'));});
test('existing campaign selection only appears when selected',()=>{assert(!render({campaignMode:'new'}).includes('TRA CHIẾN DỊCH'));assert(render({campaignMode:'existing'}).includes('TRA CHIẾN DỊCH'));});

test('optional settings and draft copies appear in their corresponding tables',()=>{const html=render({advancedSettings:emptyLauncherSettings(),onChangeAdvancedSettings:noop,copiesPanel:<span>SAO NHÁP</span>});assert(html.includes('id="ad-setting-specialCategories"'));assert(html.includes('id="ad-setting-ageMin"'));assert(html.includes('id="ad-setting-instagramId"'));assert(html.includes('SAO NHÁP'));assert.equal((html.match(/Cài đặt nâng cao<\/summary>/g)||[]).length,3);assert(!html.includes('id="ad-setting-pixelOrDatasetId"'));const post=render({flowType:'flow2_post_id',objective:'CONVERSIONS',advancedSettings:emptyLauncherSettings(),onChangeAdvancedSettings:noop});assert(post.includes('id="ad-setting-pixelOrDatasetId"'));assert(!post.includes('id="ad-setting-description"'));});
test('budget controls follow selected level while keeping group planning input',()=>{const settings=emptyLauncherSettings();const group=render({advancedSettings:{...settings,budgetLevel:'adset',budgetType:'daily',budgetAmount:'500'},onChangeAdvancedSettings:noop});assert(group.includes('role="combobox"'));assert(group.includes('id="draft-account"'));assert(group.includes('id="draft-budget"'));assert(!group.includes('id="ad-setting-budgetType"'));assert(!group.includes('id="ad-setting-budgetAmount"'));const campaign=render({advancedSettings:{...settings,budgetLevel:'campaign'},onChangeAdvancedSettings:noop});assert(campaign.includes('id="ad-setting-budgetType"'));assert(campaign.includes('id="ad-setting-budgetAmount"'));assert(!campaign.includes('id="draft-budget"'));});

test('Meta objectives and conditional messaging settings are shown without changing old drafts',()=>{const settings=emptyLauncherSettings();const html=render({objective:'OUTCOME_ENGAGEMENT',advancedSettings:{...settings,destinationType:'messaging'},onChangeAdvancedSettings:noop});for(const label of ['Mức độ nhận biết','Lưu lượng truy cập','Lượt tương tác','Khách hàng tiềm năng','Quảng cáo ứng dụng','Doanh số','Đấu giá'])assert(html.includes(label));assert(html.includes('id="draft-message"'));assert(render({objective:'CONVERSIONS'}).includes('Mục tiêu nháp cũ'));});
test('choose source once in the setup step before campaign and group',()=>{
 const html=render();
 const campaign=html.indexOf('aria-label="Chiến dịch"'),group=html.indexOf('aria-label="Nhóm quảng cáo"'),ad=html.indexOf('aria-label="Quảng cáo"'),source=html.indexOf('id="ad-source"');
 assert(source>html.indexOf('id="launcher-section-1"') && source<campaign && campaign<group && group<ad);
 assert.equal(html.split('id="ad-source"').length,2);
 assert(html.includes('thông tin chung vẫn được giữ'));
});
test('conditional destinations retain earlier selections and show only relevant fields',()=>{
 const settings=emptyLauncherSettings();const renderSettings=(objective:LauncherBuilderFormProps['objective'],destinationType:string)=>render({objective,advancedSettings:{...settings,destinationType,messagingChannel:'messenger'},onChangeAdvancedSettings:noop});
 const messaging=renderSettings('OUTCOME_ENGAGEMENT','messaging');assert(messaging.includes('id="draft-messaging-channel"'));assert(messaging.includes('value="messenger" selected'));
 const traffic=renderSettings('OUTCOME_TRAFFIC','website');assert(!traffic.includes('id="draft-messaging-channel"'));assert(!traffic.includes('value="instant_form"'));
 const previous=renderSettings('OUTCOME_APP_PROMOTION','messaging');assert(previous.includes('lựa chọn đã lưu, cần kiểm tra'));assert(previous.includes('được giữ lại khi đổi mục tiêu'));assert(previous.includes('id="draft-messaging-channel"'));
 const other=renderSettings('OUTCOME_AWARENESS','other');assert(other.includes('id="draft-other-destination"'));
});
test('account metadata is explicit and foreign or unknown currency is never silently treated as VND',()=>{
 const account={metaId:'123',name:'Tài khoản USD',accountStatus:1,currency:'USD',timeZone:'Asia/Ulaanbaatar'};
 const html=render({adAccounts:[account],adAccountMetaId:'123',multiAccountIds:['123']});assert(html.includes('Asia/Ulaanbaatar'));assert(html.includes('khác VNĐ'));assert(html.includes('chưa hỗ trợ ngân sách riêng'));
 const unknown=render({adAccounts:[],adAccountMetaId:'123',multiAccountIds:['123']});assert(unknown.includes('Chưa rõ tiền tệ'));assert(unknown.includes('khác VNĐ'));
 const vnd=render({adAccounts:[{...account,currency:'VND'}],adAccountMetaId:'123',multiAccountIds:['123']});assert(!vnd.includes('khác VNĐ'));
});
test('six objectives render as a single accessible selection without remapping old drafts',()=>{
 const html=render({objective:'OUTCOME_ENGAGEMENT'});assert.equal((html.match(/name="campaign-objective"/g)||[]).length,6);assert.match(html,/<input[^>]*checked=""[^>]*value="OUTCOME_ENGAGEMENT"/);assert(html.includes('Mục tiêu chiến dịch'));
 const old=render({objective:'CONVERSIONS'});assert(old.includes('Mục tiêu nháp cũ'));assert.doesNotMatch(old,/<input[^>]*checked=""[^>]*value="OUTCOME_SALES"/);
});

test('all sources offer the same multiple account selection and warn about missing mappings',()=>{
 for(const flowType of ['flow1_drive','flow2_post_id','flow3_video_id'] as const){
  const html=render({flowType,multiAccountIds:['1','2'],adAccounts:[{metaId:'1',name:'One',accountStatus:1,currency:'USD'},{metaId:'2',name:'Two',accountStatus:1,currency:'VND'}]});
  assert(html.includes('Tài khoản đã chọn'));assert(html.includes('Bỏ tài khoản One 1'));assert(html.includes('Chưa hỗ trợ ánh xạ riêng'));assert(html.includes('USD'));assert(html.includes('VND'));
 }
});
test('five independent editor targets and a single messaging Page in group',()=>{
 const html=render({advancedSettings:{...emptyLauncherSettings(),destinationType:'messaging'},onChangeAdvancedSettings:noop});
 for(let i=1;i<=5;i++)assert(html.includes(`id="launcher-section-${i}"`));
 assert.equal(html.split('id="draft-page"').length,2);
 assert(html.indexOf('id="draft-page"')>html.indexOf('id="launcher-section-3"'));
 assert(html.indexOf('id="draft-page"')<html.indexOf('id="launcher-section-4"'));
});
test('a selected editor step hides other sections without unmounting their data entry controls',()=>{
 for(let step=0;step<5;step++){
  const html=render({activeStep:step});
  for(let i=1;i<=5;i++){
   const section=html.match(new RegExp(`<section id="launcher-section-${i}"[^>]*>`))?.[0];
   assert(section,`section ${i} remains mounted`);
   assert.equal(section.includes('hidden=""'),i!==step+1,`step ${step+1}, section ${i}`);
  }
 }
});
test('advanced options and account identifiers are disclosed without losing editable controls',()=>{
 const account={metaId:'1234567',name:'Test account',accountStatus:1,currency:'VND',timeZone:'Asia/Ho_Chi_Minh'};
 const html=render({adAccounts:[account],multiAccountIds:['1234567'],advancedSettings:{...emptyLauncherSettings(),ageMin:'12'},onChangeAdvancedSettings:noop});
 assert.match(html,/<summary[^>]*>ID tài khoản<\/summary>/);
 assert.match(html,/>Sao chép<\/button>/);
 assert.match(html,/<summary[^>]*>Cài đặt nâng cao<\/summary>/);
 assert.match(html,/id="ad-setting-ageMin"/);
});

test('group settings show the active destination, placements and mandatory lifetime end date',()=>{
 const settings={...emptyLauncherSettings(),budgetLevel:'campaign',budgetType:'lifetime',destinationType:'website',placementMode:'automatic'};
 const form=(advancedSettings:typeof settings)=>render({advancedSettings,objective:'OUTCOME_SALES',onChangeAdvancedSettings:noop});
 const website=form(settings);
 assert.match(website,/id="ad-setting-endTime"[^>]*required/);
 for(const key of ['adsetName','adName','campaignName','conversionEvent','pixelOrDatasetId','locations','placementMode','devices','attribution','spendingLimit']){
  assert.equal(website.split('id="ad-setting-'+key+'"').length,2,key);
 }
 assert(!website.includes('id="ad-setting-placements"'));
 const messenger=form({...settings,destinationType:'messaging',placementMode:'manual'});
 assert(messenger.includes('id="ad-setting-placements"'));
 assert(!messenger.includes('id="ad-setting-pixelOrDatasetId"'));
 assert(!messenger.includes('id="ad-setting-destinationUrl"'));
});

test('quick workflow renders one compact panel at a time',()=>{
 const options={quick:{templates:[],apply:noop,edit:noop,targets:noop,save:async()=>true},advancedSettings:emptyLauncherSettings()};
 const setup=render({...options,activeStep:0}),media=render({...options,activeStep:3});
 assert.match(setup,/Cấu hình chiến dịch/);
 assert.doesNotMatch(setup,/Mô phỏng bảng tin/);
 assert.match(media,/Mô phỏng bảng tin/);
 assert.doesNotMatch(media,/Cấu hình chiến dịch/);
 assert.equal(render({...options,activeStep:5}),'');
});
test('unified setup keeps target and greeting templates while filtering controls by destination',()=>{
 const quick={templates:[],apply:noop,edit:noop,targets:noop,save:async()=>true};
 const setup=render({quick,activeStep:0,objective:'OUTCOME_ENGAGEMENT',advancedSettings:{...emptyLauncherSettings(),destinationType:'messaging'}});
 assert.match(setup,/Mẫu đối tượng/);assert.match(setup,/Luồng chào Meta/);assert.doesNotMatch(setup,/Mẫu tin nhắn|Lời chào từ quảng cáo cũ|Lịch chạy|Cách mua/);
 assert.doesNotMatch(setup,/Tiền tệ \(dữ liệu lưu\)|Trạng thái \(dữ liệu lưu\)|Sự kiện chuyển đổi/);
 const web=render({quick,activeStep:0,objective:'OUTCOME_SALES',advancedSettings:{...emptyLauncherSettings(),destinationType:'website'}});
 assert.match(web,/Sự kiện chuyển đổi/);assert.match(web,/Mẫu đối tượng/);assert.doesNotMatch(web,/Mẫu tin nhắn|Luồng chào Meta/);
});
test('saved Meta audiences and presets hide manual setup, Broad restores it',()=>{
 const quick={templates:[],apply:noop,edit:noop,targets:noop,save:async()=>true};
 const props={quick,activeStep:0,advancedSettings:emptyLauncherSettings()};
 assert.match(render(props),/setup-advanced/);
 for(const html of [render({...props,selectedTargetCodes:['MN']}),render({...props,quick:{...quick,audienceName:'Broad MN'}})]){
  assert.doesNotMatch(html,/setup-advanced|ad-setting-(campaignName|adsetName|ageMin|ageMax|genders|locations)/);
  assert.match(html,/Mẫu đối tượng/);
 }
});

test('quick setup exposes Meta refresh controls next to account selection',()=>{
 const quick={templates:[],apply:noop,save:async()=>true,edit:noop,targets:noop};
 const html=render({activeStep:0,quick,advancedSettings:emptyLauncherSettings(),onChangeAdvancedSettings:noop});
 assert.match(html,/aria-label="Làm mới tài khoản và Fanpage"/);
 assert.match(html,/NGUỒN META/);
 assert.match(html,/id="draft-account"/);
 const content=render({activeStep:3,quick,advancedSettings:emptyLauncherSettings(),onChangeAdvancedSettings:noop});
 assert.doesNotMatch(content,/NGUỒN META/);
});
