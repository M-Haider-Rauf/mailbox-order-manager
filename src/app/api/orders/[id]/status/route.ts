import { getOrderDetail } from "@/dal/order.dal";
import { handleApiError } from "@/lib/errors";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const { id } = await context.params;
    const order = await getOrderDetail(id);
    return Response.json(
      { data: order },
      {
        headers: {
          "Cache-Control": "no-store, private",
          Vary: "Cookie",
        },
      },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
