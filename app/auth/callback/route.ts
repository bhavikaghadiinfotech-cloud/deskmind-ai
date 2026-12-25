
import { NextResponse } from 'next/server';
import { authDb } from '@/lib/server';

export async function GET(req: Request) {
    const url = new URL(req.url);
    const code = url.searchParams.get('code');

    // Use the configured public application URL
    const origin = (
        process.env.NEXT_PUBLIC_APP_URL || url.origin
    ).replace(/\/+$/, '');

    if (code) {
        const db = await authDb();

        const { error } = await db.auth.exchangeCodeForSession(code);

        if (!error) {
            const next =
                url.searchParams.get('next') === '/reset-password'
                    ? '/reset-password'
                    : '/dashboard';

            return NextResponse.redirect(new URL(next, origin));
        }
    }

    return NextResponse.redirect(
        new URL('/login?error=callback', origin)
    );
}
