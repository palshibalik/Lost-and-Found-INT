import LostItem from "@/models/LostItem";
import FoundItem from "@/models/FoundItem";
import Match from "@/models/Match";
import Notification from "@/models/Notification";

const MIN_MATCH_SCORE = 30;

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

function getItemImage(item) {
  return item?.photoData || item?.imageUrl || item?.image || item?.photo || null;
}

function getDateValue(item) {
  const raw = item?.lostDate || item?.foundDate || item?.date || item?.createdAt;
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function getConfidence(score) {
  if (score >= 75) {
    return {
      label: "Strong Match",
      description: "High probability of being the same item",
      level: "high",
    };
  }
  if (score >= 50) {
    return {
      label: "Possible Match",
      description: "Several details are similar",
      level: "medium",
    };
  }
  return {
    label: "Low Confidence",
    description: "Some details match",
    level: "low",
  };
}

/**
 * Compute similarity score (0-100) and per-dimension breakdown between a LostItem and FoundItem.
 */
export function calculateMatch(lost, found) {
  let score = 0;

  const breakdown = {
    category: 0,
    name: 0,
    location: 0,
    date: 0,
    description: 0,
    image: 0,
  };

  // 1. Category (25 pts)
  if (normalize(lost.category) && normalize(lost.category) === normalize(found.category)) {
    breakdown.category = 25;
    score += 25;
  }

  // 2. Item name & brand (20 pts)
  const lostName = normalize(`${lost.itemName || ""} ${lost.brand || ""}`);
  const foundName = normalize(`${found.itemName || ""} ${found.brand || ""}`);

  if (lostName && foundName) {
    const lostWords = lostName.split(/\s+/).filter(Boolean);
    const commonWords = lostWords.filter((word) => foundName.includes(word));
    if (commonWords.length >= 2) {
      breakdown.name = 20;
      score += 20;
    } else if (commonWords.length === 1) {
      breakdown.name = 10;
      score += 10;
    }
  }

  // 3. Location (20 pts)
  const lostLocation = normalize(`${lost.lostLocation || ""} ${lost.location || ""}`);
  const foundLocation = normalize(
    `${found.foundLocation || ""} ${found.currentLocation || ""} ${found.location || ""}`
  );

  if (
    lostLocation &&
    foundLocation &&
    (foundLocation.includes(lostLocation) || lostLocation.includes(foundLocation))
  ) {
    breakdown.location = 20;
    score += 20;
  } else if (
    lostLocation &&
    foundLocation &&
    lostLocation.split(/\s+/).some((word) => word.length > 3 && foundLocation.includes(word))
  ) {
    breakdown.location = 10;
    score += 10;
  }

  // 4. Date proximity (15 pts)
  const lostDate = getDateValue(lost);
  const foundDate = getDateValue(found);
  if (lostDate && foundDate) {
    const diffDays = Math.abs(lostDate.getTime() - foundDate.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays <= 1) {
      breakdown.date = 15;
      score += 15;
    } else if (diffDays <= 3) {
      breakdown.date = 10;
      score += 10;
    } else if (diffDays <= 7) {
      breakdown.date = 5;
      score += 5;
    }
  }

  // 5. Description & identifying details (10 pts)
  const lostDesc = normalize(`${lost.description || ""} ${lost.identifyingDetails || ""}`);
  const foundDesc = normalize(`${found.description || ""} ${found.identifyingDetails || ""}`);

  if (lostDesc && foundDesc) {
    const lostWords = lostDesc.split(/\s+/).filter((word) => word.length > 3);
    const matchedWords = lostWords.filter((word) => foundDesc.includes(word));
    if (matchedWords.length >= 3) {
      breakdown.description = 10;
      score += 10;
    } else if (matchedWords.length >= 1) {
      breakdown.description = 5;
      score += 5;
    }
  }

  // 6. Image availability (10 pts)
  const lostImage = getItemImage(lost);
  const foundImage = getItemImage(found);
  if (lostImage && foundImage) {
    breakdown.image = 10;
    score += 10;
  } else if (lostImage || foundImage) {
    breakdown.image = 5;
    score += 5;
  }

  const finalScore = Math.min(score, 100);
  return {
    score: finalScore,
    confidence: getConfidence(finalScore),
    breakdown,
  };
}

async function upsertPairMatch(lostItem, foundItem) {
  if (
    ["Recovered", "Closed", "Archived"].includes(lostItem.status) ||
    ["Recovered", "Returned", "Rejected"].includes(foundItem.status)
  ) {
    return null;
  }

  const { score, confidence, breakdown } = calculateMatch(lostItem, foundItem);
  if (score < MIN_MATCH_SCORE) {
    return null;
  }

  const existing = await Match.findOne({
    lostItem: lostItem._id,
    foundItem: foundItem._id,
  });

  const isNewStrongMatch =
    score >= 75 && (!existing || existing.score < 75);

  const matchDoc = await Match.findOneAndUpdate(
    { lostItem: lostItem._id, foundItem: foundItem._id },
    {
      $set: {
        lostItemOwnerEmail: lostItem.reportedByEmail,
        foundItemReporterEmail: foundItem.reportedByEmail,
        score,
        confidence: confidence.label,
        breakdown,
      },
      $setOnInsert: { status: "Active" },
    },
    { upsert: true, new: true }
  );

  // Update highest score metadata on items
  if (score > (lostItem.matchScore || 0)) {
    const nextMatchStatus =
      score >= 75 ? "Strong match found" : score >= 50 ? "Possible match found" : "Matches found";
    await LostItem.updateOne(
      { _id: lostItem._id },
      {
        $set: {
          matchScore: score,
          matchStatus: nextMatchStatus,
          ...(score >= 75 && lostItem.status === "Searching"
            ? { status: "Match Found" }
            : {}),
        },
      }
    );
  }

  if (score > (foundItem.matchScore || 0)) {
    const nextMatchStatus =
      score >= 75 ? "Strong match found" : score >= 50 ? "Possible match found" : "Matches found";
    await FoundItem.updateOne(
      { _id: foundItem._id },
      { $set: { matchScore: score, matchStatus: nextMatchStatus } }
    );
  }

  if (isNewStrongMatch && lostItem.reportedByEmail) {
    await Notification.create({
      user: lostItem.user,
      email: lostItem.reportedByEmail,
      recipientEmail: lostItem.reportedByEmail,
      targetRole: "Student",
      type: "match",
      category: "Match",
      title: "Strong match found for your lost item",
      message: `A found "${foundItem.itemName}" matched your lost "${lostItem.itemName}" with a ${score}% confidence score.`,
      itemId: String(foundItem._id),
      itemName: foundItem.itemName,
      link: "/matches",
    });
  }

  return matchDoc;
}

export async function syncMatchesForLostItem(lostItem) {
  const foundItems = await FoundItem.find({
    status: { $nin: ["Recovered", "Returned", "Rejected"] },
  });

  const matches = [];
  for (const foundItem of foundItems) {
    const result = await upsertPairMatch(lostItem, foundItem);
    if (result) matches.push(result);
  }
  return matches;
}

export async function syncMatchesForFoundItem(foundItem) {
  const lostItems = await LostItem.find({
    status: { $nin: ["Recovered", "Closed", "Archived"] },
  });

  const matches = [];
  for (const lostItem of lostItems) {
    const result = await upsertPairMatch(lostItem, foundItem);
    if (result) matches.push(result);
  }
  return matches;
}

export async function recomputeAllMatches({ ownerEmail = null } = {}) {
  const lostFilter = {
    status: { $nin: ["Recovered", "Closed", "Archived"] },
    ...(ownerEmail ? { reportedByEmail: ownerEmail.toLowerCase() } : {}),
  };

  const [lostItems, foundItems] = await Promise.all([
    LostItem.find(lostFilter),
    FoundItem.find({ status: { $nin: ["Recovered", "Returned", "Rejected"] } }),
  ]);

  const synced = [];
  for (const lostItem of lostItems) {
    for (const foundItem of foundItems) {
      const result = await upsertPairMatch(lostItem, foundItem);
      if (result) synced.push(result);
    }
  }
  return synced;
}
