const rateLimiter = (req, res, next) => {
  // Simple in-memory storage for request counts
  const requestCounts = {};
  const windowMs = 15 * 60 * 1000; // 15 minutes
  const maxRequests = 5; // Max requests per window

  const ip = req.ip;
  const now = Date.now();

  if (!requestCounts[ip]) {
    requestCounts[ip] = { count: 1, startTime: now };
    return next();
  }

  const timeElapsed = now - requestCounts[ip].startTime;

  if (timeElapsed > windowMs) {
    // Reset for new window
    requestCounts[ip] = { count: 1, startTime: now };
    return next();
  }

  if (requestCounts[ip].count >= maxRequests) {
    return res.status(429).json({
      error: "Too many submissions from this IP, please try again later",
    });
  }

  requestCounts[ip].count++;
  next();
};

export default rateLimiter;
