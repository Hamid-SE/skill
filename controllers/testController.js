import Test from "../models/Test.js";
import Result from "../models/Result.js";

// Create test (Employer only)
export const createTest = async (req, res) => {
  try {
    const { title, category, type, timer, passingScore, questions } = req.body;

    const formattedQuestions = questions.map((q) => {
      if (type === "Coding") {
        return {
          question: q.question,
          codeTemplate: q.codeTemplate || "",
          testCases:
            q.testCases.map((tc) => ({
              input: tc.input || "",
              expectedOutput: tc.output || "",
            })) || [],
        };
      }
      if (type === "Typing") {
        return {
          question: q.question,
          typingText: q.typingText || "",
        };
      }
      if (type === "MCQ") {
        // Convert correct answer letter to text
        const correctOptionIndex = q.correctAnswer.charCodeAt(0) - 65;
        return {
          ...q,
          correctAnswerText: q.options[correctOptionIndex],
        };
      }
      return q;
    });

    const test = new Test({
      title,
      category,
      type,
      timer,
      passingScore,
      questions: formattedQuestions,
      createdBy: req.user._id,
    });

    await test.save();
    res.status(201).json({ message: "Test created", test });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
};

// Employer: Get all their tests
export const getEmployerTests = async (req, res) => {
  try {
    const tests = await Test.find({ createdBy: req.user._id });
    res.json(tests);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Employer: Get one of their own tests
export const getEmployerTestById = async (req, res) => {
  try {
    const test = await Test.findOne({
      _id: req.params.id,
      createdBy: req.user._id,
    });
    if (!test) return res.status(404).json({ message: "Test not found" });
    res.json(test);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Public test access
export const getPublicTestById = async (req, res) => {
  try {
    const test = await Test.findById(req.params.id);
    if (!test) return res.status(404).json({ message: "Test not found" });
    res.json(test);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Update test (Employer only)
export const updateTest = async (req, res) => {
  try {
    const test = await Test.findOneAndUpdate(
      { _id: req.params.id, createdBy: req.user._id },
      req.body,
      { new: true, runValidators: true }
    );
    if (!test) return res.status(404).json({ message: "Test not found" });
    res.json({ message: "Test updated", test });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Delete test (Employer only)
export const deleteTest = async (req, res) => {
  try {
    const result = await Test.findOneAndDelete({
      _id: req.params.id,
      createdBy: req.user._id,
    });
    if (!result) return res.status(404).json({ message: "Test not found" });
    res.json({ message: "Test deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Generate invite link
export const generateInviteLink = async (req, res) => {
  try {
    const { testId } = req.params;
    const baseUrl = process.env.CLIENT_URL || "http://localhost:3000";
    const inviteLink = `${baseUrl}/test/${testId}`;
    res.json({ inviteLink });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Get test results
export const getTestResults = async (req, res) => {
  try {
    const testId = req.params.testId;

    // Get test details
    const test = await Test.findById(testId);
    if (!test) {
      return res.status(404).json({ message: "Test not found" });
    }

    // Verify test ownership
    if (test.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: "Unauthorized to access these results",
      });
    }

    // Get results for this test
    const results = await Result.find({ testId });

    // Calculate statistics
    const totalCandidates = results.length;
    const passedCount = results.filter((r) => r.passed).length;
    const passRate =
      totalCandidates > 0 ? (passedCount / totalCandidates) * 100 : 0;
    const averageScore =
      totalCandidates > 0
        ? results.reduce((sum, r) => sum + r.score, 0) / totalCandidates
        : 0;

    res.json({
      results,
      stats: {
        totalCandidates,
        passedCount,
        passRate,
        averageScore,
      },
      test: {
        _id: test._id,
        title: test.title,
        category: test.category,
        type: test.type,
        timer: test.timer,
        passingScore: test.passingScore,
      },
    });
  } catch (error) {
    console.error("Error fetching results:", error);
    res.status(500).json({ message: "Failed to fetch results" });
  }
};

// Candidate: Submit test
export const submitTest = async (req, res) => {
  try {
    const { responses, timeTakenMinutes, candidateName } = req.body;

    // Validate candidateName exists and is a string
    if (candidateName === undefined || candidateName === null) {
      return res.status(400).json({
        message: "Candidate name is required",
        error: "Missing candidateName field in request body",
      });
    }

    if (typeof candidateName !== "string") {
      return res.status(400).json({
        message: "Candidate name must be a string",
        error: `Invalid candidateName type: ${typeof candidateName}`,
      });
    }

    const test = await Test.findById(req.params.id);
    if (!test) return res.status(404).json({ message: "Test not found" });

    let score = 0;
    let passed = false;
    const detailedResults = [];

    // Process based on test type
    switch (test.type) {
      case "MCQ":
        test.questions.forEach((q) => {
          const userAnswer = responses[q._id];

          // FIX: Compare with stored text instead of letter
          const isCorrect = userAnswer === q.correctAnswerText;

          if (isCorrect) score++;

          detailedResults.push({
            questionId: q._id,
            question: q.question,
            userAnswer,
            correctAnswer: q.correctAnswerText,
            isCorrect,
          });
        });
        score = Math.round((score / test.questions.length) * 100);
        break;

      case "Coding":
        for (const q of test.questions) {
          const userCode = responses[q._id] || "";
          let questionScore = 0;
          const testCaseResults = [];

          for (const testCase of q.testCases) {
            try {
              // Simulated execution - replace with actual code execution
              const output = "Simulated output";
              const isPassed = output === testCase.expectedOutput;

              testCaseResults.push({
                input: testCase.input,
                expected: testCase.expectedOutput,
                actual: output,
                passed: isPassed,
              });

              if (isPassed) questionScore++;
            } catch (e) {
              testCaseResults.push({
                input: testCase.input,
                error: e.message,
                passed: false,
              });
            }
          }

          const questionPercentage = Math.round(
            (questionScore / q.testCases.length) * 100
          );

          detailedResults.push({
            questionId: q._id,
            question: q.question,
            userCode,
            testCaseResults,
            score: questionPercentage,
          });

          score += questionPercentage;
        }
        score = Math.round(score / test.questions.length);
        break;

      case "Typing":
        for (const q of test.questions) {
          const originalText = q.typingText.trim();
          const typedText = responses[q._id]?.trim() || "";
          const totalChars = originalText.length;
          let correctChars = 0;
          const charResults = [];

          for (let i = 0; i < Math.min(totalChars, typedText.length); i++) {
            const isCorrect = originalText[i] === typedText[i];
            if (isCorrect) correctChars++;
            charResults.push({
              position: i,
              expected: originalText[i],
              actual: typedText[i],
              correct: isCorrect,
            });
          }

          const accuracy =
            totalChars > 0 ? (correctChars / totalChars) * 100 : 0;

          detailedResults.push({
            questionId: q._id,
            question: q.question,
            accuracy: Math.round(accuracy),
            charResults,
          });

          score += accuracy;
        }
        score = Math.round(score / test.questions.length);
        break;
    }

    passed = score >= test.passingScore;

    const result = new Result({
      testId: test._id,
      testType: test.type,
      candidateName: candidateName.trim(),
      score,
      passed,
      timeTakenMinutes: parseFloat(timeTakenMinutes),
      submittedAt: new Date(),
      detailedResults,
    });

    await result.save();

    res.json({
      message: "Test submitted successfully",
      score,
      passed,
      testType: test.type,
      resultId: result._id,
    });
  } catch (error) {
    console.error("Full submission error:", error);
    res.status(500).json({
      message: "Internal server error during submission",
      error: error.message,
      ...(process.env.NODE_ENV === "development" && { stack: error.stack }),
    });
  }
};
