// The bootstrap's response (TS-24, TON-288): `readBootstrap` reads the snapshot a page at a time, each page is written
// as JSON text, and the text goes through gzip as it is written, for a client that takes gzip (TS-120). So the API
// never holds the whole collection as objects, nor its JSON as one string: at most a page of each, and the gzipped
// bytes so far.
// - The response goes out whole once the read has ended, with its length: a slow client never keeps the snapshot's
//   transaction, and its database connection, open.
// - It carries `content-encoding` itself, so the compression plugin passes it on untouched.
// - The route keeps `bootstrapSchema` as its documented response: the JSON is that schema, built by hand.

import { readBootstrap, type Database } from "@tonaris/db";

import { acceptsGzip } from "../compression";
import { presentAlbum, type ArtworkSigner } from "../img/artwork";

export async function bootstrapResponse(
  db: Database,
  signer: ArtworkSigner,
  accountId: string,
  request: Request,
  pageSize?: number,
): Promise<Response> {
  const sent: (Uint8Array<ArrayBuffer> | string)[] = [];
  const gzip =
    request.method !== "HEAD" && acceptsGzip(request) ? new CompressionStream("gzip") : undefined;
  const writer = gzip?.writable.getWriter();
  const draining = gzip
    ? (async () => {
        for await (const chunk of gzip.readable) sent.push(chunk);
      })()
    : undefined;
  const encoder = new TextEncoder();
  const write = async (text: string) => {
    if (writer) await writer.write(encoder.encode(text));
    else sent.push(text);
  };

  try {
    /** The list part whose array is open, and whether it has a row yet. */
    let open: { part: string; rows: boolean } | undefined;
    await readBootstrap(
      db,
      accountId,
      async (page) => {
        if (page.part === "seq") return write(`{"seq":${page.value}`);
        if (open && open.part !== page.part) {
          await write("]");
          open = undefined;
        }
        if (page.part === "defaults") return write(`,"defaults":${JSON.stringify(page.value)}`);
        const rows: unknown[] =
          page.part === "albums"
            ? page.value.map((album) => presentAlbum(signer, album))
            : page.value;
        let text = rows.length > 0 ? JSON.stringify(rows).slice(1, -1) : "";
        if (!open) {
          open = { part: page.part, rows: false };
          text = `,${JSON.stringify(page.part)}:[${text}`;
        } else if (text && open.rows) {
          text = `,${text}`;
        }
        open.rows ||= rows.length > 0;
        if (text) await write(text);
      },
      pageSize,
    );
    await write(open ? "]}" : "}");
    await writer?.close();
    await draining;
  } catch (error) {
    await writer?.abort(error).catch(() => undefined);
    await draining?.catch(() => undefined);
    throw error;
  }

  const headers = new Headers({ "content-type": "application/json;charset=utf-8" });
  if (gzip) {
    headers.set("content-encoding", "gzip");
    headers.set("vary", "accept-encoding");
  }
  return new Response(new Blob(sent), { headers });
}
