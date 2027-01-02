export type Option={id:string;name:string};
export function resourceOptions(items:Option[],query:string,manual:boolean){
 const normalize=(v:string)=>v.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d');
 const q=normalize(query).replace(/^act_(?=\d+$)/,'');
 const options=items.filter(item=>item.id.includes(q)||normalize(item.name).includes(q));
 const exact=options.find(item=>item.id===q);
 if(exact)return [exact,...options.filter(x=>x.id!==q)];
 if(manual&&/^\d{1,30}$/.test(q))options.push({id:q,name:'Dùng ID này'});
 return options;
}
