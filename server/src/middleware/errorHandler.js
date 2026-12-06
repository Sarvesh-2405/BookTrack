const multer = require('multer');

function errorHandler(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'Uploaded image exceeds the maximum allowed size.',
      });
    }
    return res.status(400).json({
      success: false,
      message: err.message || 'File upload failed.',
    });
  }

  if (err.isOperational) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err.code === 'P2002') {
    return res.status(409).json({
      success: false,
      message: 'A record with this value already exists.',
    });
  }

  if (err.code === 'P2025') {
    return res.status(404).json({
      success: false,
      message: 'Requested record was not found.',
    });
  }

  if (err.code === 'P2003') {
    return res.status(409).json({
      success: false,
      message: 'Referenced record was modified or removed by another user. Please refresh and try again.',
    });
  }

  if (err.code === 'P2024' || err.code === 'P2034') {
    return res.status(503).json({
      success: false,
      message: 'Server is busy handling concurrent updates. Please try again in a moment.',
    });
  }

  if (err.code === 'P2023') {
    return res.status(400).json({
      success: false,
      message: 'Invalid ID format provided.',
    });
  }

  if (err.name === 'PrismaClientInitializationError') {
    const msg = err.message || '';
    console.error('Database initialization error:', msg);
    if (msg.includes('Authentication failed')) {
      return res.status(500).json({
        success: false,
        message: 'Database authentication failed. Check your PostgreSQL password in server/.env.',
      });
    }
    if (msg.includes('does not exist')) {
      return res.status(500).json({
        success: false,
        message: 'PostgreSQL database "booktrack" does not exist yet. Create it and run "npx prisma migrate deploy".',
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Cannot connect to PostgreSQL. Make sure the PostgreSQL service is running and server/.env is configured.',
    });
  }

  if (err.code === 'P1000') {
    console.error('Database authentication error (P1000):', err.message);
    return res.status(500).json({
      success: false,
      message: 'Database authentication failed. Check the PostgreSQL username/password in server/.env.',
    });
  }

  if (err.code === 'P1001' || err.code === 'P1003') {
    console.error('Database connection error:', err.code, err.message);
    return res.status(500).json({
      success: false,
      message: 'Cannot connect to the "booktrack" PostgreSQL database. Verify PostgreSQL is running and the database exists.',
    });
  }

  if (err.code === 'P2021') {
    console.error('Missing database table (P2021):', err.message);
    return res.status(500).json({
      success: false,
      message: 'Database tables are missing. Run "npx prisma migrate deploy" in the server folder.',
    });
  }

  console.error('Unhandled error:', err);
  return res.status(500).json({
    success: false,
    message: 'Something went wrong on the server. Please try again.',
  });
}

module.exports = errorHandler;
