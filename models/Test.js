import mongoose from "mongoose";

// Define question schema
const questionSchema = new mongoose.Schema({
  question: String,
  options: [String],
  correctAnswer: String,
  codeTemplate: String,
  testCases: [
    {
      type: mongoose.Schema.Types.Mixed,
    },
  ],
});

// Define test schema
const testSchema = new mongoose.Schema(
  {
    title: String,
    category: String,
    type: { type: String, enum: ["MCQ", "Typing", "Coding"], required: true },
    timer: Number,
    passingScore: Number,
    questions: [questionSchema],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// Create and export Test model
const Test = mongoose.model("Test", testSchema);
export default Test;
