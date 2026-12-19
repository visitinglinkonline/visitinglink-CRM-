import { webhook } from '@/lib/server/services/payment'
export const runtime='nodejs'
export async function POST(request:Request){return webhook(request)}
