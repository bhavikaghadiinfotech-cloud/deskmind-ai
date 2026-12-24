import 'server-only';
import Stripe from 'stripe';
import { env, HttpError } from './server';
export function stripe() { const key=env('STRIPE_SECRET_KEY'); if(!key.startsWith('sk_test_')) throw new HttpError(503,'Only Stripe test mode is enabled for this demo.'); return new Stripe(key); }
export function priceId(plan:string) {
  if(!['starter','pro'].includes(plan)) throw new HttpError(400,'Select Starter or Pro.');
  const name=`STRIPE_${plan.toUpperCase()}_PRICE_ID`;
  const value=env(name);
  if(!/^price_[A-Za-z0-9]+$/.test(value)) throw new HttpError(503,`${name} must be a Stripe test-mode recurring Price ID starting with price_. Update the server configuration and restart the app.`);
  return value;
}
