class AppError extends Error {
  constructor(message, statusCode = 400, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
  }
}

const DEFAULT_CATEGORIES = [
  'Spiritual',
  'Religious',
  'Educational',
  'Fiction',
  'Biography',
  'Self-help',
  'Competitive Exams',
  "Children's Books",
  'Other',
];

const SUPPORTED_LANGUAGES = [
  'English',
  'Hindi',
  'Marathi',
  'Gujarati',
  'Sanskrit',
  'Tamil',
  'Telugu',
  'Bengali',
  'Other',
];

module.exports = {
  AppError,
  DEFAULT_CATEGORIES,
  SUPPORTED_LANGUAGES,
};
