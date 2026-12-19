import * as service from '@/lib/server/services/sales-access';
import { dispatch } from '@/lib/server/gateway';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  return dispatch(request, service.POST, 'sales-access');
}
