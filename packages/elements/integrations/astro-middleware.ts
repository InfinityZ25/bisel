import { drawResponse } from "@bisel/elements/server";

export const onRequest = async (_: unknown, next: () => Promise<Response>) => drawResponse(await next());
