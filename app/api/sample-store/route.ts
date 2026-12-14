import { storeIndex } from '@/lib/store/api'

/** What the sample store offers a shopping agent. Static. */
export function GET() {
  return Response.json(storeIndex())
}
