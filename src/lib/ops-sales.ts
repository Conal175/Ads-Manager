import {validInsightRequest} from './meta-insights';
export type Sale={product:string;date:string;orders:number;revenue:number;cost:number};
export function validSale(x:Sale):boolean{
 return !!x&&typeof x.product==='string'&&/^[A-Z0-9.-]{1,35}$/.test(x.product)&&validInsightRequest('ad',x.date,x.date)&&[x.orders,x.revenue,x.cost].every(n=>Number.isSafeInteger(n)&&n>=0);
}
