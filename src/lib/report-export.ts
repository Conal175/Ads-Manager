export function reportCsv(rows:unknown[][]){
 return '\uFEFF'+rows.map(row=>row.map(value=>{
  const raw=String(value??'');
  const safe=typeof value==='string'&&(/^\s*[=+@-]/.test(raw)||/^\d{15,}$/.test(raw))?"'"+raw:raw;
  return '"'+safe.replaceAll('"','""')+'"';
 }).join(',')).join('\r\n');
}
