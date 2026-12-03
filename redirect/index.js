// The old address (sl-minigolf.sl-minigolf-association.workers.dev): every page
// moves to the same path and query on the new address.
export default {
  fetch(req) {
    const u = new URL(req.url);
    u.protocol = "https:";
    u.hostname = "sl.minigolf-association.workers.dev";
    u.port = "";
    return Response.redirect(u.toString(), 301);
  },
};
