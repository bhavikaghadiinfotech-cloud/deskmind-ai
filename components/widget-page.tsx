'use client';
import { useEffect,useState } from 'react';
import Chat from './chat';
import { demoData } from '@/lib/demo';
import type { Agent } from '@/lib/types';
export default function WidgetPage(){const [agent,setAgent]=useState<Agent|null>(null);const [error,setError]=useState('');useEffect(()=>{const id=new URLSearchParams(location.search).get('agent');if(id==='demo'){const frame=requestAnimationFrame(()=>setAgent(demoData.agent));return()=>cancelAnimationFrame(frame);}fetch('/api/widget?id='+encodeURIComponent(id||'')).then(async r=>{const data=await r.json();if(!r.ok)throw new Error(data.error);if(data.allowed_domains?.length&&window.parent!==window){const parent=new URLSearchParams(location.search).get('parent');if(!parent||!data.allowed_domains.includes(parent))throw new Error('This website is not allowed to embed this assistant.');}setAgent(data);}).catch(e=>setError(e.message));},[]);return <main className="widget-page">{agent?<Chat agent={agent} demo={agent.id==='demo'}/>:<div className="empty">{error||'Opening your assistant…'}</div>}</main>;}
