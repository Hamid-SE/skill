import mongoose from "mongoose";

const resultSchema = new mongoose.Schema({
  testId: { type: mongoose.Schema.Types.ObjectId, ref: "Test", required: true },
  testType: { type: String, enum: ["MCQ", "Coding", "Typing"], required: true },
  candidateName: { type: String, required: true },
  score: { type: Number, required: true },
  passed: { type: Boolean, required: true },
  timeTakenMinutes: { type: Number, required: true },
  submittedAt: { type: Date, default: Date.now },
  detailedResults: mongoose.Schema.Types.Mixed,
});

const Result = mongoose.model("Result", resultSchema);
export default Result;
