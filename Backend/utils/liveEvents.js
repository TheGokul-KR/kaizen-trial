const { loadSession } = require("./session");
const { canReadTicket, sameId } = require("./ticketAccess");

async function deliver(socket, event, payload, allowed) {
  try {
    const session = await loadSession(socket.data.token);
    if (!session) {
      socket.disconnect(true);
    } else if (allowed(session.user)) {
      socket.emit(event, payload);
    }
  } catch (error) {
    if (error.name === "TokenExpiredError" || error.name === "JsonWebTokenError") socket.disconnect(true);
    else console.error("Live update authorization failed:", error.message);
  }
}

async function emitTicketEvent(io, event, ticket, previousTechnician, previousStatus) {
  if (!io) return;
  const sockets = await io.in("ticket-updates").fetchSockets();
  const payload = { _id: String(ticket._id || ticket.id) };
  await Promise.all(sockets.map((socket) => deliver(socket, event, payload, (user) =>
    canReadTicket(ticket, user) ||
    (user.role === "Technician" && previousTechnician && sameId(previousTechnician, user.id)) ||
    (user.role === "HOD" && previousStatus && canReadTicket({
      department: ticket.department, createdBy: ticket.createdBy, status: previousStatus,
    }, user))
  )));
}

async function emitPersonalEvent(io, userId, event, payload) {
  if (!io) return;
  const sockets = await io.in("user:" + userId).fetchSockets();
  await Promise.all(sockets.map((socket) => deliver(socket, event, payload, (user) =>
    sameId(userId, user.id)
  )));
}

module.exports = { emitTicketEvent, emitPersonalEvent };
