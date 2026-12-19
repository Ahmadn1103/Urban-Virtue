import { BagFullError, addToBag, catalogUnavailable, clearBag, getBagAndSyncCount, parseAddRequest } from "@/lib/bag";

// GET /api/bag: the shopper's bag, priced from the catalogue
export async function GET() {
  try {
    return Response.json(await getBagAndSyncCount());
  } catch (err) {
    return catalogUnavailable(err);
  }
}

// POST /api/bag: add a ready-made fragrance  { kind: "product", slug, variant, qty? }
//                or a custom blend           { notes, size, parts?, inscription?, qty? }
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Expected a JSON body." }, { status: 400 });
  }

  try {
    const parsed = await parseAddRequest(body);
    if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });
    const { bag, itemId } = await addToBag(parsed.item);
    return Response.json({ ...bag, itemId }, { status: 201 });
  } catch (err) {
    if (err instanceof BagFullError) {
      return Response.json({ error: err.message }, { status: 409 });
    }
    return catalogUnavailable(err);
  }
}

// DELETE /api/bag: empty the bag
export async function DELETE() {
  return Response.json(await clearBag());
}
