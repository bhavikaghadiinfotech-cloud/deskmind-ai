import { NextResponse } from 'next/server';
import { authDb } from '@/lib/server';
export async function GET(req:Request) { const url=new URL(req.url); const code=url.searchParams.get('code'); if(code) { const db=await authDb(); const {error}=await db.auth.exchangeCodeForSession(code); if(!error) return NextResponse.redirect(new URL(url.searchParams.get('next')==='/reset-password'?'/reset-password':'/dashboard',url.origin)); } return NextResponse.redirect(new URL('/login?error=callback',url.origin)); }
