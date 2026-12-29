import pages from "../out/pages.js";
import { serve } from "./auth";

export default {
  fetch(request: Request, env: Parameters<typeof serve>[1]) {
    return serve(request, env, pages);
  },
};
