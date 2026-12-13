import { NextResponse } from 'next/server';
export function ok(data:unknown,status=200){return NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});}
export function fail(e:unknown,status=400){const error=e instanceof Error?e.message:'Beklenmeyen bir hata oluştu.';return ok({error},status);}
export async function body(req:Request){const size=Number(req.headers.get('content-length')||0);if(size>6000)throw new Error('İstek çok büyük.');return req.json();}
