const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { queueSystem } = require('../data/mockData');

const router = express.Router();

// Verify token middleware
const verifyToken = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access token required'
    });
  }
  next();
};

// Join payment queue
router.post('/join', verifyToken, (req, res) => {
  try {
    const { hallTicket, cartSnapshot } = req.body;

    if (!hallTicket || !cartSnapshot) {
      return res.status(400).json({
        success: false,
        message: 'Hall ticket and cart snapshot are required'
      });
    }

    // Check if user is already in queue
    const existingTicket = queueSystem.activeTickets.find(
      ticket => ticket.studentId === hallTicket.toUpperCase()
    );

    if (existingTicket) {
      return res.json({
        success: true,
        message: 'Already in queue',
        ticket: existingTicket
      });
    }

    // Create new queue ticket
    const ticketId = uuidv4();
    const position = queueSystem.activeTickets.length + 1;
    const estimatedWaitTime = Math.ceil(position / queueSystem.processingRate) * 60; // in seconds

    const queueTicket = {
      ticketId,
      studentId: hallTicket.toUpperCase(),
      cartSnapshot,
      createdAt: new Date(),
      position,
      etaSeconds: estimatedWaitTime,
      state: 'waiting',
      retryCounters: {
        paymentAttempts: 0,
        maxRetries: 3
      }
    };

    queueSystem.activeTickets.push(queueTicket);

    res.json({
      success: true,
      message: 'Joined payment queue successfully',
      ticket: {
        ticketId: queueTicket.ticketId,
        position: queueTicket.position,
        etaSeconds: queueTicket.etaSeconds,
        estimatedWaitTime: `${Math.floor(estimatedWaitTime / 60)}m ${estimatedWaitTime % 60}s`,
        state: queueTicket.state
      }
    });

  } catch (error) {
    console.error('Join queue error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to join queue'
    });
  }
});

// Get queue status
router.get('/status/:ticketId', verifyToken, (req, res) => {
  try {
    const { ticketId } = req.params;

    const ticket = queueSystem.activeTickets.find(t => t.ticketId === ticketId);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Queue ticket not found'
      });
    }

    // Update position and ETA
    const currentPosition = queueSystem.activeTickets.indexOf(ticket) + 1;
    const estimatedWaitTime = Math.ceil(currentPosition / queueSystem.processingRate) * 60;

    // Update ticket
    ticket.position = currentPosition;
    ticket.etaSeconds = estimatedWaitTime;

    // Simulate queue progression
    if (currentPosition === 1 && ticket.state === 'waiting') {
      ticket.state = 'processing';
      ticket.etaSeconds = 30; // 30 seconds to process
    }

    res.json({
      success: true,
      ticket: {
        ticketId: ticket.ticketId,
        position: ticket.position,
        etaSeconds: ticket.etaSeconds,
        estimatedWaitTime: `${Math.floor(ticket.etaSeconds / 60)}m ${ticket.etaSeconds % 60}s`,
        state: ticket.state,
        createdAt: ticket.createdAt,
        canProceedToPayment: ticket.position === 1 && ticket.state === 'processing'
      }
    });

  } catch (error) {
    console.error('Get queue status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get queue status'
    });
  }
});

// Leave queue
router.post('/leave/:ticketId', verifyToken, (req, res) => {
  try {
    const { ticketId } = req.params;

    const ticketIndex = queueSystem.activeTickets.findIndex(t => t.ticketId === ticketId);
    if (ticketIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Queue ticket not found'
      });
    }

    // Remove ticket from queue
    queueSystem.activeTickets.splice(ticketIndex, 1);

    // Update positions of remaining tickets
    queueSystem.activeTickets.forEach((ticket, index) => {
      ticket.position = index + 1;
      ticket.etaSeconds = Math.ceil(ticket.position / queueSystem.processingRate) * 60;
    });

    res.json({
      success: true,
      message: 'Left queue successfully'
    });

  } catch (error) {
    console.error('Leave queue error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to leave queue'
    });
  }
});

// Get queue statistics
router.get('/stats', verifyToken, (req, res) => {
  try {
    const totalTickets = queueSystem.activeTickets.length;
    const processingTickets = queueSystem.activeTickets.filter(t => t.state === 'processing').length;
    const waitingTickets = queueSystem.activeTickets.filter(t => t.state === 'waiting').length;

    res.json({
      success: true,
      stats: {
        totalTickets,
        processingTickets,
        waitingTickets,
        processingRate: queueSystem.processingRate,
        estimatedWaitTime: Math.ceil(totalTickets / queueSystem.processingRate) * 60,
        queueHealth: totalTickets < 100 ? 'good' : totalTickets < 300 ? 'moderate' : 'busy'
      }
    });

  } catch (error) {
    console.error('Get queue stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get queue statistics'
    });
  }
});

// Simulate queue processing (for demo purposes)
router.post('/simulate-processing', (req, res) => {
  try {
    // This endpoint simulates queue processing for demo
    const processingTickets = queueSystem.activeTickets.filter(t => t.state === 'processing');
    
    if (processingTickets.length > 0) {
      // Remove processed tickets
      processingTickets.forEach(ticket => {
        const index = queueSystem.activeTickets.indexOf(ticket);
        if (index !== -1) {
          queueSystem.activeTickets.splice(index, 1);
        }
      });

      // Update positions
      queueSystem.activeTickets.forEach((ticket, index) => {
        ticket.position = index + 1;
        ticket.etaSeconds = Math.ceil(ticket.position / queueSystem.processingRate) * 60;
        
        // Move first waiting ticket to processing
        if (index === 0 && ticket.state === 'waiting') {
          ticket.state = 'processing';
          ticket.etaSeconds = 30;
        }
      });
    }

    res.json({
      success: true,
      message: 'Queue processing simulated',
      remainingTickets: queueSystem.activeTickets.length
    });

  } catch (error) {
    console.error('Simulate processing error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to simulate processing'
    });
  }
});


module.exports = router;
