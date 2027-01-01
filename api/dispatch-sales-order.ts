import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";
const jwksUrl=process.env.NEON_AUTH_JWKS_URL,issuer=process.env.NEON_AUTH_ISSUER,databaseUrl=process.env.DATABASE_URL;
const jwks=jwksUrl?createRemoteJWKSet(new URL(jwksUrl)):null;
export default async function handler(req:any,res:any){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Method not allowed."});}
 const h=req.headers.authorization,token=typeof h==="string"&&h.startsWith("Bearer ")?h.slice(7):"";
 if(!token)return res.status(401).json({error:"Authentication required."});
 if(!jwks||!issuer||!databaseUrl)return res.status(503).json({error:"Service is not configured."});
 let userId:string;try{const v=await jwtVerify(token,jwks,{issuer});if(typeof v.payload.sub!=="string"||!v.payload.sub)throw 0;userId=v.payload.sub;}catch{return res.status(401).json({error:"Session is invalid or expired."});}
 const id=typeof req.body?.order_id==="string"?req.body.order_id:"";
 if(!/^[0-9a-f-]{36}$/i.test(id))return res.status(400).json({error:"Choose a valid sales order."});
 try{
  const selectedWorkspaceId=typeof request.headers["x-workspace-id"]==="string"?request.headers["x-workspace-id"]:"";if(!selectedWorkspaceId)return res.status(400).json({error:"Select an active workspace."});
  const sql=neon(databaseUrl),m=await sql`SELECT organisation_id,role FROM public.memberships WHERE auth_user_id=${userId} AND organisation_id=${selectedWorkspaceId} LIMIT 2`;
  if(m.length!==1)return res.status(m.length?409:403).json({error:m.length?"Select a workspace before dispatching.":"Workspace membership required."});
  if(!["owner","storekeeper"].includes(m[0].role))return res.status(403).json({error:"Your role cannot dispatch stock."});
  const rows=await sql`WITH target AS MATERIALIZED (SELECT so.id,so.warehouse_id FROM public.sales_orders so JOIN public.warehouses w ON w.id=so.warehouse_id AND w.organisation_id=so.organisation_id WHERE so.id=${id} AND so.organisation_id=${m[0].organisation_id} AND so.status='confirmed' FOR UPDATE OF so), locked_products AS MATERIALIZED (SELECT p.id FROM public.products p WHERE p.organisation_id=${m[0].organisation_id} AND EXISTS (SELECT 1 FROM public.order_lines ol JOIN target t ON t.id=ol.order_id WHERE ol.product_id=p.id) FOR UPDATE OF p), line_stock AS (SELECT ol.product_id,SUM(ol.quantity) AS quantity,COALESCE((SELECT SUM(im.quantity_delta) FROM public.inventory_movements im JOIN target t ON t.warehouse_id=im.warehouse_id WHERE im.product_id=ol.product_id),0) AS available FROM public.order_lines ol JOIN target t ON t.id=ol.order_id JOIN locked_products lp ON lp.id=ol.product_id GROUP BY ol.product_id), valid AS (SELECT t.id,t.warehouse_id FROM target t WHERE EXISTS(SELECT 1 FROM public.order_lines ol WHERE ol.order_id=t.id) AND NOT EXISTS(SELECT 1 FROM line_stock WHERE available<quantity)), movements AS (INSERT INTO public.inventory_movements(warehouse_id,product_id,quantity_delta,movement_type,reference_id) SELECT v.warehouse_id,ol.product_id,-ol.quantity,'dispatch',v.id FROM valid v JOIN public.order_lines ol ON ol.order_id=v.id RETURNING id), changed AS (UPDATE public.sales_orders so SET status='delivered' FROM valid v WHERE so.id=v.id RETURNING so.id,so.order_number,so.status) SELECT changed.*, (SELECT COUNT(*) FROM movements)::int AS movement_count FROM changed`;
  if(!rows.length){const found=await sql`SELECT status FROM public.sales_orders WHERE id=${id} AND organisation_id=${m[0].organisation_id}`;if(!found.length)return res.status(404).json({error:"Sales order not found in this workspace."});if(found[0].status!=="confirmed")return res.status(409).json({error:"Only confirmed orders can be dispatched."});return res.status(409).json({error:"Insufficient stock for one or more order lines. No stock was dispatched."});}
  return res.status(200).json({order:rows[0]});
 }catch{return res.status(503).json({error:"Order dispatch failed. Please try again."});}
}