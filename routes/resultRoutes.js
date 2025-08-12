import express from "express";
import Result from "../models/Result.js";
import Test from "../models/Test.js";
import protect from "../middleware/authMiddleware.js";
import onlyEmployer from "../middleware/roleMiddleware.js";

const router = express.Router();

// Save test result
router.post("/", protect, async (req, res) => {
  try {
    const { testId, candidate, score, responses } = req.body;

    const test = await Test.findById(testId);
    if (!test) {
      return res.status(404).json({ message: "Test not found" });
    }

    const passed = score >= test.passingScore;

    // Get all results for this test to calculate percentile
    const results = await Result.find({ test: testId });
    const scores = results.map((r) => r.score);
    scores.push(score);

    scores.sort((a, b) => a - b);
    const position = scores.indexOf(score);
    const percentile = (position / scores.length) * 100;

    const result = new Result({
      test: testId,
      candidate,
      score,
      percentile,
      passed,
      responses,
    });

    await result.save();
    res.status(201).json(result);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get results for a test (Employer only)
router.get("/test/:testId", protect, onlyEmployer, async (req, res) => {
  try {
    const results = await Result.find({ test: req.params.testId })
      .populate("test", "title passingScore")
      .sort({ createdAt: -1 });

    res.json(results);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
