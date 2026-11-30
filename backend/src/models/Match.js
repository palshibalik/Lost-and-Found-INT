import mongoose from "mongoose";

const matchSchema = new mongoose.Schema(
  {
    lostItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LostItem",
      required: true,
    },
    foundItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FoundItem",
      required: true,
    },
    lostItemOwnerEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: "",
    },
    foundItemReporterEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: "",
    },
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    confidence: {
      type: String,
      enum: ["Strong Match", "Possible Match", "Low Confidence"],
      default: "Low Confidence",
    },
    breakdown: {
      category: { type: Number, default: 0 },
      name: { type: Number, default: 0 },
      location: { type: Number, default: 0 },
      date: { type: Number, default: 0 },
      description: { type: Number, default: 0 },
      image: { type: Number, default: 0 },
    },
    status: {
      type: String,
      enum: ["Active", "Dismissed", "Claimed", "Resolved"],
      default: "Active",
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        delete ret.__v;
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

matchSchema.index({ lostItem: 1, foundItem: 1 }, { unique: true });
matchSchema.index({ lostItemOwnerEmail: 1, score: -1 });

const Match = mongoose.models.Match || mongoose.model("Match", matchSchema);
export default Match;
