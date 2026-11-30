import mongoose from "mongoose";

const lostItemSchema = new mongoose.Schema(
  {
    itemName: {
      type: String,
      required: [true, "Item name is required."],
      trim: true,
    },
    category: {
      type: String,
      required: [true, "Category is required."],
      trim: true,
    },
    brand: {
      type: String,
      trim: true,
      default: "",
    },
    color: {
      type: String,
      trim: true,
      default: "",
    },
    lostDate: {
      type: String,
      required: [true, "Lost date is required."],
      trim: true,
    },
    lostTime: {
      type: String,
      trim: true,
      default: "",
    },
    location: {
      type: String,
      required: [true, "Last seen location is required."],
      trim: true,
    },
    description: {
      type: String,
      required: [true, "Description is required."],
      trim: true,
    },
    identifyingDetails: {
      type: String,
      trim: true,
      default: "",
    },
    photoName: {
      type: String,
      default: null,
    },
    photoData: {
      type: String,
      default: null,
    },
    imageUrl: {
      type: String,
      default: null,
    },
    cloudinaryPublicId: {
      type: String,
      default: null,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reportedBy: {
      type: String,
      trim: true,
      default: "Campus User",
    },
    reportedByEmail: {
      type: String,
      lowercase: true,
      trim: true,
      required: true,
    },
    status: {
      type: String,
      enum: ["Searching", "Match Found", "Claimed", "Recovered", "Closed", "Archived"],
      default: "Searching",
    },
    claimStatus: {
      type: String,
      default: "Open",
    },
    matchStatus: {
      type: String,
      default: "Searching for matches",
    },
    matchScore: {
      type: Number,
      default: 0,
    },
    adminReviewed: {
      type: Boolean,
      default: false,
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

lostItemSchema.index({ itemName: "text", category: "text", location: "text", description: "text" });
lostItemSchema.index({ reportedByEmail: 1, createdAt: -1 });
lostItemSchema.index({ status: 1, category: 1 });

const LostItem =
  mongoose.models.LostItem || mongoose.model("LostItem", lostItemSchema);
export default LostItem;
