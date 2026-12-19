import * as service from '@/lib/server/services/state';
import { dispatch } from '@/lib/server/gateway';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return dispatch(request, service.GET, 'state');
}

export async function POST(request: Request) {
  return dispatch(request, service.POST, 'state');
}
