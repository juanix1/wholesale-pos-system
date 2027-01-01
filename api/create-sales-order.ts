import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";
const jwksUrl=process.env.NEON_AUTH_JWKS_URL, issuer=process.env.NEON_AUTH_ISSUER, databaseUrl=process.env.DATABASE_URL;
const jwks=jwksUrl?createRemoteJWKSet(new URL(jwksUrl)):null;
const clean=(v:unknown,min=1,max=200)=>typeof v==="string"&&v.trim().length>=min&&v.trim().length<=max?v.trim():null;
export default async function handler(req:any,res:any){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Method not allowed."});}
 const h=req.headers.authorization, token=typeof h==="string"&&h.startsWith("Bearer ")?h.slice(7):"";
 if(!token)return res.status(401).json({error:"Authentication required."});
 if(!jwks||!issuer||!databaseUrl)return res.status(503).json({error:"Service is not configured."});
 let userId:string;
 try{const v=await jwtVerify(token,jwks,{issuer});if(typeof v.payload.sub!=="string"||!v.payload.sub)throw new Error();userId=v.payload.sub;}catch{return res.status(401).json({error:"Session is invalid or expired."});}
 const body=req.body&&typeof req.body==="object"?req.body:{};
 try{
  const selectedWorkspaceId=typeof request.headers["x-workspace-id"]==="string"?request.headers["x-workspace-id"]:"";if(!selectedWorkspaceId)return res.status(400).json({error:"Select an active workspace."});
  const sql=neon(databaseUrl);
  const memberships=await sql`SELECT organisation_id AS scope_id, role FROM public.memberships WHERE auth_user_id=${userId} AND organisation_id=${selectedWorkspaceId} LIMIT 2`;
  if(memberships.length!==1)return res.status(memberships.length?409:403).json({error:memberships.length?"Select a workspace before continuing.":"Workspace membership required."});
  if(!["owner","sales"].includes(memberships[0].role))return res.status(403).json({error:"Your workspace role cannot perform this operation."});
  const scopeId=memberships[0].scope_id;
  
  const customerId=clean(body.customer_id,36,36),warehouseId=clean(body.warehouse_id,36,36),items=Array.isArray(body.items)?body.items:[];
  if(!customerId||!warehouseId||items.length<1||items.length>100)return res.status(400).json({error:"Choose a customer, warehouse and add between 1 and 100 items."});
  const list=items.map((x:any)=>({product_id:clean(x?.product_id,36,36),quantity:Number(x?.quantity),unit:clean(x?.unit,1,30)}));
  if(list.some(x=>!x.product_id||!Number.isFinite(x.quantity)||x.quantity<=0||!x.unit))return res.status(400).json({error:"Each line needs a product, unit and positive quantity."});
  const refs=await sql`SELECT (SELECT COUNT(*) FROM public.customers WHERE id=${customerId} AND organisation_id=${scopeId}) AS customer_ok,(SELECT COUNT(*) FROM public.warehouses WHERE id=${warehouseId} AND organisation_id=${scopeId}) AS warehouse_ok`;
  if(!Number(refs[0].customer_ok)||!Number(refs[0].warehouse_ok))return res.status(400).json({error:"Choose a customer and warehouse belonging to this workspace."});
  const number="SO-"+Date.now().toString(36).toUpperCase()+"-"+crypto.randomUUID().slice(0,5).toUpperCase();
  const rows=await sql`WITH requested AS (SELECT * FROM jsonb_to_recordset(${JSON.stringify(list)}::jsonb) AS x(product_id uuid,quantity numeric,unit text)), matched AS (SELECT p.id,r.quantity,r.unit,pr.unit_price FROM requested r JOIN public.products p ON p.id=r.product_id AND p.organisation_id=${scopeId} AND p.base_unit=r.unit JOIN LATERAL (SELECT rule.unit_price FROM public.price_rules rule WHERE rule.organisation_id=${scopeId} AND rule.product_id=p.id AND (rule.customer_id IS NULL OR rule.customer_id=${customerId}) AND rule.min_quantity<=r.quantity AND rule.valid_from<=CURRENT_DATE AND (rule.valid_to IS NULL OR rule.valid_to>=CURRENT_DATE) ORDER BY (rule.customer_id IS NOT NULL) DESC,rule.min_quantity DESC,rule.valid_from DESC LIMIT 1) pr ON true), created AS (INSERT INTO public.sales_orders(organisation_id,customer_id,warehouse_id,order_number,status,total) SELECT ${scopeId},${customerId},${warehouseId},${number},'draft',SUM(quantity*unit_price) FROM matched HAVING COUNT(*)=(SELECT COUNT(*) FROM requested) RETURNING id,order_number,total,status), lines AS (INSERT INTO public.order_lines(order_id,product_id,quantity,unit,unit_price,line_total) SELECT c.id,m.id,m.quantity,m.unit,m.unit_price,m.quantity*m.unit_price FROM created c CROSS JOIN matched m RETURNING id) SELECT id,order_number,total,status FROM created`;
  if(!rows.length)return res.status(400).json({error:"One or more products are not available in this workspace."});
  return res.status(201).json({order:rows[0]});
 }catch(error){
  if(error&&typeof error==="object"&&"code" in error&&(error as any).code==="23505")return res.status(409).json({error:"A duplicate or conflicting record already exists."});
  return res.status(503).json({error:"The operation could not be completed. Please check the details and try again."});
 }
}
