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
 const warehouseId=typeof req.body?.warehouse_id==="string"?req.body.warehouse_id:"",productId=typeof req.body?.product_id==="string"?req.body.product_id:"",quantity=Number(req.body?.quantity);
 if(!/^[0-9a-f-]{36}$/i.test(warehouseId)||!/^[0-9a-f-]{36}$/i.test(productId)||!Number.isFinite(quantity)||quantity<=0||quantity>100000000)return res.status(400).json({error:"Choose a warehouse, product and positive stock quantity."});
 try{
  const selectedWorkspaceId=typeof request.headers["x-workspace-id"]==="string"?request.headers["x-workspace-id"]:"";if(!selectedWorkspaceId)return res.status(400).json({error:"Select an active workspace."});
  const sql=neon(databaseUrl),m=await sql`SELECT organisation_id,role FROM public.memberships WHERE auth_user_id=${userId} AND organisation_id=${selectedWorkspaceId} LIMIT 2`;
  if(m.length!==1)return res.status(m.length?409:403).json({error:m.length?"Select an organisation before receiving stock.":"Organisation membership required."});
  if(!["owner","storekeeper"].includes(m[0].role))return res.status(403).json({error:"Your role cannot receive stock."});
  const rows=await sql`WITH refs AS (SELECT w.id AS warehouse_id,p.id AS product_id FROM public.warehouses w JOIN public.products p ON p.organisation_id=w.organisation_id WHERE w.id=${warehouseId} AND p.id=${productId} AND w.organisation_id=${m[0].organisation_id}), inserted AS (INSERT INTO public.inventory_movements(warehouse_id,product_id,quantity_delta,movement_type) SELECT warehouse_id,product_id,${quantity},'receipt' FROM refs RETURNING id,warehouse_id,product_id,quantity_delta,movement_type,created_at) SELECT * FROM inserted`;
  if(!rows.length)return res.status(400).json({error:"The selected product and warehouse must belong to this organisation."});
  return res.status(201).json({movement:rows[0]});
 }catch{return res.status(503).json({error:"Stock receipt could not be recorded. Please try again."});}
}