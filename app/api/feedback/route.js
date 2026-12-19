import * as service from '@/lib/server/services/feedback';
import { dispatch } from '@/lib/server/gateway';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  return dispatch(request, service.GET, 'feedback');
}

export async function POST(request) {
  return dispatch(request, service.POST, 'feedback');
}
