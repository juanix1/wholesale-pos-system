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
  if(m.length!==1)return res.status(m.length?409:403).json({error:m.length?"Select a workspace before continuing.":"Workspace membership required."});
  if(!["owner","sales"].includes(m[0].role))return res.status(403).json({error:"Your role cannot confirm sales orders."});
  const rows=await sql`UPDATE public.sales_orders SET status='confirmed' WHERE id=${id} AND organisation_id=${m[0].organisation_id} AND status='draft' AND EXISTS(SELECT 1 FROM public.order_lines l WHERE l.order_id=sales_orders.id) RETURNING id,order_number,status,total`;
  if(!rows.length)return res.status(409).json({error:"Order not found in this workspace or it is no longer a draft."});
  return res.status(200).json({order:rows[0]});
 }catch{return res.status(503).json({error:"Sales order could not be confirmed. Please try again."});}
}