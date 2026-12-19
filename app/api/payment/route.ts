import * as service from '@/lib/server/services/payment';
import { dispatch } from '@/lib/server/gateway';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';


export async function POST(request: Request) {
  return dispatch(request, service.POST, 'payment');
}
