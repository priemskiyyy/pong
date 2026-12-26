/** One answer as JSON. Nothing on the way may keep it, because it belongs to one person. */
export const toResponse = (
  status: number,
  body: object,
  headers: { [name: string]: string } = {},
) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...headers,
      "content-type": "application/json",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
