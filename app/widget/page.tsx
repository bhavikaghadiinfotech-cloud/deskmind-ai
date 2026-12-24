import { Suspense } from 'react';
import WidgetPage from '@/components/widget-page';
export default function Page(){return <Suspense fallback={null}><WidgetPage/></Suspense>;}
