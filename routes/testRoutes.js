import express from "express";
import {
  createTest,
  getEmployerTests,
  getEmployerTestById,
  getPublicTestById,
  updateTest,
  deleteTest,
  generateInviteLink,
  submitTest,
  getTestResults,
} from "../controllers/testController.js";
import protect from "../middleware/authMiddleware.js";
import onlyEmployer from "../middleware/roleMiddleware.js";
import submitLimiter from "../middleware/rateLimiter.js";

const router = express.Router();

// Employer routes
router.post("/create", protect, onlyEmployer, createTest);
router.get("/", protect, onlyEmployer, getEmployerTests);
router.get("/employer/:id", protect, onlyEmployer, getEmployerTestById);
router.put("/:id", protect, onlyEmployer, updateTest);
router.delete("/:id", protect, onlyEmployer, deleteTest);
router.get("/invite/:testId", protect, onlyEmployer, generateInviteLink);

// Test results route
router.get("/results/:testId", protect, onlyEmployer, getTestResults);

// Public / Candidate routes
router.get("/:id", getPublicTestById);
router.post("/:id/submit", submitLimiter, submitTest);

export default router;
