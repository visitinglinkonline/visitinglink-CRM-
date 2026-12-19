import * as service from '@/lib/server/services/upload';
import { dispatch } from '@/lib/server/gateway';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  return dispatch(request, service.POST, 'upload');
}
