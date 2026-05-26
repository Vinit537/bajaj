const Ticket = require("../models/Ticket");

const statusOrder = ["open", "in_progress", "resolved", "closed"];

const slaTargets = {
  urgent: 60,
  high: 240,
  medium: 1440,
  low: 4320,
};

const addDerivedFields = (ticket) => {
  const obj = ticket.toObject();

  const endTime = obj.resolvedAt ? obj.resolvedAt : new Date();

  const ageMinutes = Math.floor(
    (new Date(endTime) - new Date(obj.createdAt)) / (1000 * 60)
  );

  obj.ageMinutes = ageMinutes;

  obj.slaBreached =
    ageMinutes > slaTargets[obj.priority];

  return obj;
};

const createTicket = async (req, res) => {
  try {
    const ticket = await Ticket.create(req.body);

    res.status(201).json(addDerivedFields(ticket));
  } catch (error) {
    res.status(400).json({
      message: error.message,
    });
  }
};

const getTickets = async (req, res) => {
  try {
    const { status, priority, breached } = req.query;

    const filter = {};

    if (status) filter.status = status;

    if (priority) filter.priority = priority;

    const tickets = await Ticket.find(filter);

    let result = tickets.map(addDerivedFields);

    if (breached === "true") {
      result = result.filter(
        (ticket) => ticket.slaBreached
      );
    }

    res.json(result);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

const updateTicket = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({
        message: "Ticket not found",
      });
    }

    const { status } = req.body;

    const currentIndex =
      statusOrder.indexOf(ticket.status);

    const newIndex =
      statusOrder.indexOf(status);

    if (
      newIndex !== currentIndex + 1 &&
      newIndex !== currentIndex - 1
    ) {
      return res.status(400).json({
        message: "Invalid status transition",
      });
    }

    ticket.status = status;

    if (status === "resolved") {
      ticket.resolvedAt = new Date();
    }

    if (status !== "resolved") {
      ticket.resolvedAt = null;
    }

    await ticket.save();

    res.json(addDerivedFields(ticket));
  } catch (error) {
    res.status(400).json({
      message: error.message,
    });
  }
};

const deleteTicket = async (req, res) => {
  try {
    await Ticket.findByIdAndDelete(req.params.id);

    res.json({
      message: "Ticket deleted",
    });
  } catch (error) {
    res.status(400).json({
      message: error.message,
    });
  }
};

const getStats = async (req, res) => {
  try {
    const tickets = await Ticket.find();

    const result = tickets.map(addDerivedFields);

    const stats = {
      open: 0,
      in_progress: 0,
      resolved: 0,
      closed: 0,
      breached: 0,
    };

    result.forEach((ticket) => {
      stats[ticket.status]++;

      if (
        ticket.slaBreached &&
        ticket.status !== "closed"
      ) {
        stats.breached++;
      }
    });

    res.json(stats);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

module.exports = {
  createTicket,
  getTickets,
  updateTicket,
  deleteTicket,
  getStats,
};