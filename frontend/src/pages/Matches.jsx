
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../utils/api";
import { seedDemoItemsForUser } from "../utils/demoData";
import {
    ArrowRight,
    BarChart3,
    CheckCircle2,
    ChevronDown,
    Clock3,
    Eye,
    FileSearch,
    Filter,
    Image as ImageIcon,
    MapPin,
    RefreshCw,
    Search,
    ShieldCheck,
    Sparkles,
    Target,
    UserCheck,
    X,
    Zap,
} from "lucide-react";

const LOST_STORAGE_KEY = "campusFindLostReports";
const FOUND_STORAGE_KEY = "campusFindFoundReports";
const CLAIMS_STORAGE_KEY = "campusFindClaims";
const NOTIFICATIONS_STORAGE_KEY = "campusFindNotifications";

const getCurrentUserEmail = () => {
    return localStorage.getItem("campusFindUserEmail") || "";
};

const normalize = (value) => {
    return String(value || "").trim().toLowerCase();
};

const getItemImage = (item) => {
    return (
        item?.photoData ||
        item?.image ||
        item?.imageUrl ||
        item?.photo ||
        null
    );
};

const getDateValue = (item) => {
    const date =
        item?.lostDate ||
        item?.foundDate ||
        item?.date ||
        item?.createdAt;

    if (!date) return null;

    const parsed = new Date(date);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const formatDate = (item) => {
    const date = getDateValue(item);

    if (!date) return "Date not available";

    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const calculateMatch = (lost, found) => {
    let score = 0;

    const breakdown = {
        category: 0,
        name: 0,
        location: 0,
        date: 0,
        description: 0,
        image: 0,
    };

    // Category - 25 points
    if (
        normalize(lost.category) &&
        normalize(lost.category) === normalize(found.category)
    ) {
        breakdown.category = 25;
        score += 25;
    }

    // Item name / brand - 20 points
    const lostName = normalize(
        `${lost.itemName || ""} ${lost.brand || ""}`
    );

    const foundName = normalize(
        `${found.itemName || ""} ${found.brand || ""}`
    );

    if (lostName && foundName) {
        const lostWords = lostName.split(/\s+/).filter(Boolean);

        const commonWords = lostWords.filter((word) =>
            foundName.includes(word)
        );

        if (commonWords.length >= 2) {
            breakdown.name = 20;
            score += 20;
        } else if (commonWords.length === 1) {
            breakdown.name = 10;
            score += 10;
        }
    }

    // Location - 20 points
    const lostLocation = normalize(
        `${lost.lostLocation || ""} ${lost.location || ""}`
    );

    const foundLocation = normalize(
        `${found.foundLocation || ""} ${found.currentLocation || ""} ${
            found.location || ""
        }`
    );

    if (
        lostLocation &&
        foundLocation &&
        (foundLocation.includes(lostLocation) ||
            lostLocation.includes(foundLocation))
    ) {
        breakdown.location = 20;
        score += 20;
    } else if (
        lostLocation &&
        foundLocation &&
        lostLocation.split(/\s+/).some((word) => {
            return word.length > 3 && foundLocation.includes(word);
        })
    ) {
        breakdown.location = 10;
        score += 10;
    }

    // Date - 15 points
    const lostDate = getDateValue(lost);
    const foundDate = getDateValue(found);

    if (lostDate && foundDate) {
        const difference = Math.abs(
            lostDate.getTime() - foundDate.getTime()
        );

        const differenceInDays =
            difference / (1000 * 60 * 60 * 24);

        if (differenceInDays <= 1) {
            breakdown.date = 15;
            score += 15;
        } else if (differenceInDays <= 3) {
            breakdown.date = 10;
            score += 10;
        } else if (differenceInDays <= 7) {
            breakdown.date = 5;
            score += 5;
        }
    }

    // Description - 10 points
    const lostDescription = normalize(
        `${lost.description || ""} ${lost.identifyingDetails || ""}`
    );

    const foundDescription = normalize(
        `${found.description || ""} ${found.identifyingDetails || ""}`
    );

    if (lostDescription && foundDescription) {
        const lostWords = lostDescription
            .split(/\s+/)
            .filter((word) => word.length > 3);

        const matchedWords = lostWords.filter((word) =>
            foundDescription.includes(word)
        );

        if (matchedWords.length >= 3) {
            breakdown.description = 10;
            score += 10;
        } else if (matchedWords.length >= 1) {
            breakdown.description = 5;
            score += 5;
        }
    }

    // Image availability - 10 points
    const lostImage = getItemImage(lost);
    const foundImage = getItemImage(found);

    if (lostImage && foundImage) {
        breakdown.image = 10;
        score += 10;
    } else if (lostImage || foundImage) {
        breakdown.image = 5;
        score += 5;
    }

    return {
        score: Math.min(score, 100),
        breakdown,
    };
};

const getConfidence = (score) => {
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
};

const confidenceStyles = {
    high: {
        badge: "bg-[#FBE9E3] text-[#B93515] border-[#14231B]",
        icon: "text-[#B93515]",
        progress: "bg-[#B93515]",
        score: "text-[#B93515]",
        soft: "bg-[#FBE9E3]",
    },
    medium: {
        badge: "bg-[#FBE9E3] text-[#B93515] border-[#14231B]",
        icon: "text-[#B93515]",
        progress: "bg-[#B93515]",
        score: "text-[#B93515]",
        soft: "bg-[#FBE9E3]",
    },
    low: {
        badge: "bg-[#F4EFE6] text-[#55604F] border-[#14231B]",
        icon: "text-[#55604F]",
        progress: "bg-[#F4EFE6]0",
        score: "text-[#14231B]",
        soft: "bg-[#F4EFE6]",
    },
};

function StatCard({ icon: Icon, label, value, description }) {
    return (
        <div className="rounded-xl border-2 border-[#14231B] bg-[#FBF8F1] shadow-[6px_6px_0_#14231B] p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-start justify-between gap-4">
                <div>
                    <p className="text-sm font-medium text-[#55604F]">
                        {label}
                    </p>

                    <p className="mt-2 text-3xl font-bold tracking-tight text-[#14231B] font-display">
                        {value}
                    </p>

                    <p className="mt-1 text-xs text-[#55604F]">
                        {description}
                    </p>
                </div>

                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FBE9E3]">
                    <Icon className="h-5 w-5 text-[#B93515]" />
                </div>
            </div>
        </div>
    );
}

function DetailRow({ icon: Icon, label, value }) {
    return (
        <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F4EFE6]">
                <Icon className="h-4 w-4 text-[#55604F]" />
            </div>

            <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-[#8A9384]">
                    {label}
                </p>

                <p className="mt-0.5 truncate text-sm font-medium text-[#14231B]">
                    {value || "Not specified"}
                </p>
            </div>
        </div>
    );
}

function ItemPreview({ item, type }) {
    const image = getItemImage(item);

    return (
        <div className="overflow-hidden rounded-2xl border border-[#14231B] bg-[#F4EFE6]">
            <div className="relative flex h-52 items-center justify-center overflow-hidden bg-[#F4EFE6]">
                {image ? (
                    <img
                        src={image}
                        alt={item?.itemName || "Item"}
                        className="h-full w-full object-contain"
                    />
                ) : (
                    <div className="flex flex-col items-center justify-center text-[#8A9384]">
                        <ImageIcon className="h-10 w-10" />
                        <p className="mt-2 text-sm">
                            No photo available
                        </p>
                    </div>
                )}

                <div className="absolute left-4 top-4">
                    <span
                        className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold shadow-sm ${
                            type === "lost"
                                ? "bg-[#FBF8F1] text-rose-600"
                                : "bg-[#FBF8F1] text-[#B93515]"
                        }`}
                    >
                        {type === "lost" ? (
                            <FileSearch className="h-3.5 w-3.5" />
                        ) : (
                            <ShieldCheck className="h-3.5 w-3.5" />
                        )}

                        {type === "lost"
                            ? "Lost Report"
                            : "Found Report"}
                    </span>
                </div>
            </div>

            <div className="p-4">
                <h3 className="truncate text-base font-bold text-[#14231B] font-display">
                    {item?.itemName || "Unnamed Item"}
                </h3>

                <p className="mt-1 text-sm text-[#55604F]">
                    {item?.category || "Category not specified"}
                </p>
            </div>
        </div>
    );
}

export default function Matches() {
    const [matches, setMatches] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [confidenceFilter, setConfidenceFilter] = useState("all");
    const [sortBy, setSortBy] = useState("score");
    const [selectedMatch, setSelectedMatch] = useState(null);
    const [claimLoading, setClaimLoading] = useState(false);
    // AI Q&A state
    const [aiStatus, setAiStatus] = useState(null); // null|"loading-questions"|"ready"|"checking"|"done"
    const [aiQuestions, setAiQuestions] = useState([]);  // string[]
    const [aiAnswers, setAiAnswers] = useState([]);       // string[]
    const [aiResult, setAiResult] = useState(null);

    const loadMatches = () => {
        setLoading(true);

        try {
            // Seed demo items for logged-in user if none exist yet
            const currentEmail = getCurrentUserEmail();
            seedDemoItemsForUser(currentEmail);

            const lostReports = JSON.parse(
                localStorage.getItem(LOST_STORAGE_KEY) || "[]"
            );

            const foundReports = JSON.parse(
                localStorage.getItem(FOUND_STORAGE_KEY) || "[]"
            );

            const userLostReports = currentEmail
                ? lostReports.filter(
                      (item) =>
                          normalize(item.reportedByEmail) ===
                          normalize(currentEmail)
                  )
                : lostReports;

            const calculatedMatches = [];

            userLostReports.forEach((lostItem) => {
                foundReports.forEach((foundItem) => {
                    const result = calculateMatch(
                        lostItem,
                        foundItem
                    );

                    if (result.score >= 30) {
                        const confidence = getConfidence(
                            result.score
                        );

                        calculatedMatches.push({
                            id: `${lostItem.id}-${foundItem.id}`,
                            lostItem,
                            foundItem,
                            score: result.score,
                            breakdown: result.breakdown,
                            confidence,
                        });
                    }
                });
            });

            setMatches(calculatedMatches);
        } catch (error) {
            console.error(
                "Error loading matches:",
                error
            );

            setMatches([]);
        } finally {
            setTimeout(() => {
                setLoading(false);
            }, 300);
        }
    };

    useEffect(() => {
        loadMatches();
    }, []);

    const filteredMatches = useMemo(() => {
        let result = [...matches];

        if (search.trim()) {
            const query = normalize(search);

            result = result.filter((match) => {
                const searchableText = normalize(
                    `${match.lostItem?.itemName || ""} ${
                        match.lostItem?.category || ""
                    } ${match.lostItem?.lostLocation || ""} ${
                        match.foundItem?.itemName || ""
                    } ${match.foundItem?.category || ""} ${
                        match.foundItem?.foundLocation || ""
                    } ${match.foundItem?.currentLocation || ""}`
                );

                return searchableText.includes(query);
            });
        }

        if (confidenceFilter !== "all") {
            result = result.filter(
                (match) =>
                    match.confidence.level ===
                    confidenceFilter
            );
        }

        result.sort((a, b) => {
            if (sortBy === "score") {
                return b.score - a.score;
            }

            if (sortBy === "newest") {
                const aDate =
                    getDateValue(a.foundItem)?.getTime() || 0;

                const bDate =
                    getDateValue(b.foundItem)?.getTime() || 0;

                return bDate - aDate;
            }

            if (sortBy === "oldest") {
                const aDate =
                    getDateValue(a.foundItem)?.getTime() || 0;

                const bDate =
                    getDateValue(b.foundItem)?.getTime() || 0;

                return aDate - bDate;
            }

            return 0;
        });

        return result;
    }, [
        matches,
        search,
        confidenceFilter,
        sortBy,
    ]);

    const stats = useMemo(() => {
        const total = matches.length;

        const high = matches.filter(
            (match) => match.confidence.level === "high"
        ).length;

        const medium = matches.filter(
            (match) => match.confidence.level === "medium"
        ).length;

        const average =
            total > 0
                ? Math.round(
                      matches.reduce(
                          (sum, match) =>
                              sum + match.score,
                          0
                      ) / total
                  )
                : 0;

        return {
            total,
            high,
            medium,
            average,
        };
    }, [matches]);

    // Load AI-generated ownership questions when a match is selected
    const openClaimModal = async (match) => {
        setSelectedMatch(match);
        setAiStatus("loading-questions");
        setAiQuestions([]);
        setAiAnswers([]);
        setAiResult(null);
        try {
            const res = await apiRequest("/claims/generate-questions", {
                method: "POST",
                body: JSON.stringify({ foundItem: match.foundItem }),
            });
            const qs = res?.questions || [];
            setAiQuestions(qs);
            setAiAnswers(qs.map(() => ""));
            setAiStatus("ready");
        } catch {
            // Fallback: single generic field
            setAiQuestions(["Please describe any unique identifying details that prove this item is yours."]);
            setAiAnswers([""]);
            setAiStatus("ready");
        }
    };

    const closeClaimModal = () => {
        setSelectedMatch(null);
        setAiStatus(null);
        setAiQuestions([]);
        setAiAnswers([]);
        setAiResult(null);
    };

    const handleAnswerChange = (index, value) => {
        setAiAnswers((prev) => {
            const next = [...prev];
            next[index] = value;
            return next;
        });
        setAiResult(null); // reset result if user edits answers
    };

    // "Check" â€” verify answers against found item via Groq AI
    const runCheck = async () => {
        if (!selectedMatch || aiQuestions.length === 0) return;
        const hasAnyAnswer = aiAnswers.some((a) => a.trim());
        if (!hasAnyAnswer) return;
        setAiStatus("checking");
        setAiResult(null);
        try {
            const res = await apiRequest("/claims/verify-answers", {
                method: "POST",
                body: JSON.stringify({
                    foundItem: selectedMatch.foundItem,
                    lostItem: selectedMatch.lostItem,
                    questions: aiQuestions,
                    answers: aiAnswers,
                }),
            });
            if (res?.verification) {
                setAiResult(res.verification);
                setAiStatus("done");
            } else {
                setAiStatus("ready");
            }
        } catch {
            setAiStatus("ready");
        }
    };

    const submitClaim = async () => {
        if (!selectedMatch) return;

        setClaimLoading(true);

        try {
            const currentEmail = getCurrentUserEmail();

            const existingClaims = JSON.parse(
                localStorage.getItem(CLAIMS_STORAGE_KEY) || "[]"
            );

            const alreadyClaimed = existingClaims.some(
                (claim) =>
                    claim.foundItemId === selectedMatch.foundItem.id &&
                    normalize(claim.claimantEmail) === normalize(currentEmail)
            );

            if (alreadyClaimed) {
                setClaimLoading(false);
                return;
            }

            // Build combined proof text from Q&A
            const proofText = aiQuestions
                .map((q, i) => `Q: ${q}\nA: ${aiAnswers[i] || "(no answer)"}`)
                .join("\n\n");

            const finalMessage = proofText || "I believe this found item belongs to me.";

            // If not yet checked, run AI verification now on submit
            let finalAiResult = aiResult;
            if (!finalAiResult) {
                try {
                    const isMongoId = /^[a-f0-9]{24}$/i.test(
                        String(selectedMatch.foundItem.id || "")
                    );
                    if (isMongoId) {
                        const backendClaim = await apiRequest("/claims", {
                            method: "POST",
                            body: JSON.stringify({
                                foundItemId: selectedMatch.foundItem.id,
                                lostItemId: /^[a-f0-9]{24}$/i.test(
                                    String(selectedMatch.lostItem.id || "")
                                )
                                    ? selectedMatch.lostItem.id
                                    : undefined,
                                message: finalMessage,
                                proofDetails: proofText,
                                matchScore: selectedMatch.score,
                            }),
                        });
                        if (backendClaim?.claim) {
                            finalAiResult = {
                                score: backendClaim.claim.aiVerificationScore,
                                verdict: backendClaim.claim.aiVerdict,
                                matchingPoints: backendClaim.claim.aiMatchingPoints || [],
                                conflictingPoints: backendClaim.claim.aiConflictingPoints || [],
                                reasoning: backendClaim.claim.aiReasoning,
                            };
                        }
                    } else {
                        const verifyRes = await apiRequest("/claims/verify-answers", {
                            method: "POST",
                            body: JSON.stringify({
                                foundItem: selectedMatch.foundItem,
                                lostItem: selectedMatch.lostItem,
                                questions: aiQuestions,
                                answers: aiAnswers,
                            }),
                        });
                        if (verifyRes?.verification) {
                            finalAiResult = verifyRes.verification;
                        }
                    }
                } catch (aiErr) {
                    console.warn("AI verification fallback:", aiErr.message);
                }
            }

            const newClaim = {
                id: `claim-${Date.now()}`,
                lostItemId: selectedMatch.lostItem.id,
                foundItemId: selectedMatch.foundItem.id,
                foundItemName: selectedMatch.foundItem.itemName || "",
                lostItemName: selectedMatch.lostItem.itemName || "",
                claimantEmail: currentEmail,
                claimantName: localStorage.getItem("campusFindUserName") || "Campus User",
                message: finalMessage,
                ownershipDetails: proofText,
                proofDetails: proofText,
                aiQuestions,
                aiAnswers,
                matchScore: selectedMatch.score,
                aiVerificationScore: finalAiResult?.score ?? null,
                aiVerdict: finalAiResult?.verdict ?? null,
                aiMatchingPoints: finalAiResult?.matchingPoints ?? [],
                aiConflictingPoints: finalAiResult?.conflictingPoints ?? [],
                aiReasoning: finalAiResult?.reasoning ?? null,
                status: "Pending Review",
                createdAt: new Date().toISOString(),
            };

            localStorage.setItem(
                CLAIMS_STORAGE_KEY,
                JSON.stringify([...existingClaims, newClaim])
            );

            // Update found item claim status
            const foundReports = JSON.parse(
                localStorage.getItem(FOUND_STORAGE_KEY) || "[]"
            );
            localStorage.setItem(
                FOUND_STORAGE_KEY,
                JSON.stringify(
                    foundReports.map((item) =>
                        item.id === selectedMatch.foundItem.id
                            ? { ...item, claimStatus: "Claim Submitted", recoveryStatus: "Claim Under Review" }
                            : item
                    )
                )
            );

            // Notification
            const notifications = JSON.parse(
                localStorage.getItem(NOTIFICATIONS_STORAGE_KEY) || "[]"
            );
            localStorage.setItem(
                NOTIFICATIONS_STORAGE_KEY,
                JSON.stringify([
                    {
                        id: `notification-${Date.now()}`,
                        type: "claim",
                        title: "Claim Submitted",
                        message: `Your claim for "${selectedMatch.foundItem.itemName || "the found item"}" has been submitted for review.`,
                        read: false,
                        createdAt: new Date().toISOString(),
                        userEmail: currentEmail,
                    },
                    ...notifications,
                ])
            );

            closeClaimModal();
            loadMatches();
        } catch (error) {
            console.error("Error submitting claim:", error);
        } finally {
            setClaimLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#F4EFE6]">
            {/* Header */}
            <div className="border-b border-[#14231B] bg-[#FBF8F1]">
                <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <div className="flex items-center gap-3">
                                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#B93515] shadow-sm">
                                    <Sparkles className="h-5 w-5 text-white" />
                                </div>

                                <div>
                                    <h1 className="text-2xl font-bold tracking-tight text-[#14231B] font-display sm:text-3xl">
                                        Smart Matches
                                    </h1>

                                    <p className="mt-1 text-sm text-[#55604F]">
                                        Potential matches between
                                        your lost report and
                                        found items.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700">
                            <CheckCircle2 className="h-4 w-4" />
                            Matches ranked by confidence
                        </div>
                    </div>
                </div>
            </div>

            <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
                {/* Stats */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard
                        icon={Target}
                        label="Total Matches"
                        value={stats.total}
                        description="Potential matches found"
                    />

                    <StatCard
                        icon={Zap}
                        label="Strong Matches"
                        value={stats.high}
                        description="High confidence results"
                    />

                    <StatCard
                        icon={BarChart3}
                        label="Possible Matches"
                        value={stats.medium}
                        description="Need further verification"
                    />

                    <StatCard
                        icon={Sparkles}
                        label="Average Confidence"
                        value={`${stats.average}%`}
                        description="Across all detected matches"
                    />
                </div>

                {/* Matching Engine */}
                <div className="mt-6 overflow-hidden rounded-2xl border border-[#14231B] bg-gradient-to-r from-indigo-50 via-white to-blue-50">
                    <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-start gap-4">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FBF8F1] shadow-sm ring-1 ring-indigo-100">
                                <Sparkles className="h-5 w-5 text-[#B93515]" />
                            </div>

                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <h2 className="font-bold text-[#14231B] font-display">
                                        Smart Matching Engine
                                    </h2>

                                    <span className="rounded-full bg-[#FBE9E3] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#B93515]">
                                        AI Ready
                                    </span>
                                </div>

                                <p className="mt-1 max-w-2xl text-sm leading-6 text-[#55604F]">
                                    Matches are calculated using
                                    category, item details,
                                    location, date, description
                                    and photo availability.
                                </p>
                            </div>
                        </div>

                        <button
                            onClick={loadMatches}
                            disabled={loading}
                            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#14231B] bg-[#FBF8F1] px-4 py-2.5 text-sm font-semibold text-[#14231B] shadow-sm transition hover:border-[#14231B] hover:text-[#B93515] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            <RefreshCw
                                className={`h-4 w-4 ${
                                    loading
                                        ? "animate-spin"
                                        : ""
                                }`}
                            />
                            Refresh Matches
                        </button>
                    </div>
                </div>

                {/* Filters */}
                <div className="mt-6 rounded-xl border-2 border-[#14231B] bg-[#FBF8F1] shadow-[6px_6px_0_#14231B] p-4 shadow-sm">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
                        {/* Search */}
                        <div className="relative flex-1">
                            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A9384]" />

                            <input
                                type="text"
                                value={search}
                                onChange={(e) =>
                                    setSearch(
                                        e.target.value
                                    )
                                }
                                placeholder="Search item, category or location..."
                                className="w-full rounded-xl border border-[#14231B] bg-[#F4EFE6] py-3 pl-10 pr-4 text-sm text-[#14231B] outline-none transition placeholder:text-[#8A9384] focus:border-[#B93515] focus:bg-[#FBF8F1] focus:ring-4 focus:ring-[#B93515]/20"
                            />
                        </div>

                        <div className="flex flex-col gap-3 sm:flex-row">
                            {/* Confidence */}
                            <div className="relative">
                                <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A9384]" />

                                <select
                                    value={
                                        confidenceFilter
                                    }
                                    onChange={(e) =>
                                        setConfidenceFilter(
                                            e.target.value
                                        )
                                    }
                                    className="w-full appearance-none rounded-xl border border-[#14231B] bg-[#FBF8F1] py-3 pl-10 pr-10 text-sm font-medium text-[#14231B] outline-none transition focus:border-[#B93515] focus:ring-4 focus:ring-[#B93515]/20 sm:w-48"
                                >
                                    <option value="all">
                                        All Confidence
                                    </option>
                                    <option value="high">
                                        Strong Matches
                                    </option>
                                    <option value="medium">
                                        Possible Matches
                                    </option>
                                    <option value="low">
                                        Low Confidence
                                    </option>
                                </select>

                                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A9384]" />
                            </div>

                            {/* Sort */}
                            <div className="relative">
                                <select
                                    value={sortBy}
                                    onChange={(e) =>
                                        setSortBy(
                                            e.target.value
                                        )
                                    }
                                    className="w-full appearance-none rounded-xl border border-[#14231B] bg-[#FBF8F1] py-3 pl-4 pr-10 text-sm font-medium text-[#14231B] outline-none transition focus:border-[#B93515] focus:ring-4 focus:ring-[#B93515]/20 sm:w-48"
                                >
                                    <option value="score">
                                        Highest Confidence
                                    </option>
                                    <option value="newest">
                                        Newest First
                                    </option>
                                    <option value="oldest">
                                        Oldest First
                                    </option>
                                </select>

                                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A9384]" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Results Header */}
                <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <h2 className="text-xl font-bold text-[#14231B] font-display">
                            Matching Results
                        </h2>

                        <p className="mt-1 text-sm text-[#55604F]">
                            Showing{" "}
                            <span className="font-semibold text-[#14231B]">
                                {filteredMatches.length}
                            </span>{" "}
                            of{" "}
                            <span className="font-semibold text-[#14231B]">
                                {matches.length}
                            </span>{" "}
                            matches
                        </p>
                    </div>

                    <div className="flex items-center gap-2 text-sm text-[#55604F]">
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        Ranked by confidence score
                    </div>
                </div>

                {/* Loading */}
                {loading && (
                    <div className="mt-5 space-y-5">
                        {[1, 2].map((item) => (
                            <div
                                key={item}
                                className="animate-pulse rounded-xl border-2 border-[#14231B] bg-[#FBF8F1] shadow-[6px_6px_0_#14231B] p-6"
                            >
                                <div className="h-5 w-32 rounded bg-slate-200" />

                                <div className="mt-5 h-3 w-full rounded bg-slate-200" />

                                <div className="mt-6 grid gap-5 lg:grid-cols-2">
                                    <div className="h-72 rounded-xl bg-[#F4EFE6]" />
                                    <div className="h-72 rounded-xl bg-[#F4EFE6]" />
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Empty */}
                {!loading &&
                    filteredMatches.length === 0 && (
                        <div className="mt-5 rounded-2xl border border-dashed border-[#14231B] bg-[#FBF8F1] px-6 py-16 text-center">
                            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FBE9E3]">
                                <Target className="h-8 w-8 text-[#B93515]" />
                            </div>

                            <h3 className="mt-5 text-lg font-bold text-[#14231B] font-display">
                                No matches found
                            </h3>

                            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#55604F]">
                                We couldn't find a matching found
                                item based on your current
                                reports and filters.
                            </p>

                            {(search ||
                                confidenceFilter !==
                                    "all") && (
                                <button
                                    onClick={() => {
                                        setSearch("");
                                        setConfidenceFilter(
                                            "all"
                                        );
                                    }}
                                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#B93515] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#9E2D11]"
                                >
                                    Clear Filters
                                </button>
                            )}

                            {!search &&
                                confidenceFilter ===
                                    "all" && (
                                    <Link
                                        to="/report-lost"
                                        className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#B93515] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#9E2D11]"
                                    >
                                        Report Lost Item
                                        <ArrowRight className="h-4 w-4" />
                                    </Link>
                                )}
                        </div>
                    )}

                {/* Match Cards */}
                {!loading &&
                    filteredMatches.length > 0 && (
                        <div className="mt-5 space-y-6">
                            {filteredMatches.map(
                                (match) => {
                                    const styles =
                                        confidenceStyles[
                                            match.confidence
                                                .level
                                        ];

                                    return (
                                        <div
                                            key={
                                                match.id
                                            }
                                            className="overflow-hidden rounded-xl border-2 border-[#14231B] bg-[#FBF8F1] shadow-[6px_6px_0_#14231B] shadow-sm transition hover:shadow-md"
                                        >
                                            {/* Match Header */}
                                            <div className="border-b border-[#14231B]/15 p-5 sm:p-6">
                                                <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span
                                                            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-bold ${styles.badge}`}
                                                        >
                                                            <CheckCircle2 className="h-4 w-4" />
                                                            {
                                                                match
                                                                    .confidence
                                                                    .label
                                                            }
                                                        </span>

                                                        <span className="inline-flex items-center gap-2 rounded-full bg-[#F4EFE6] px-3.5 py-2 text-sm font-semibold text-[#14231B]">
                                                            <Sparkles className="h-4 w-4 text-[#B93515]" />
                                                            Smart Match
                                                        </span>
                                                    </div>

                                                    <div className="lg:text-right">
                                                        <p className="text-xs font-semibold uppercase tracking-wider text-[#8A9384]">
                                                            Match
                                                            Confidence
                                                        </p>

                                                        <div
                                                            className={`mt-1 text-4xl font-black tracking-tight ${styles.score}`}
                                                        >
                                                            {
                                                                match.score
                                                            }
                                                            %
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Confidence Bar */}
                                                <div className="mt-6">
                                                    <div className="mb-2 flex items-center justify-between text-sm">
                                                        <span className="font-semibold text-[#55604F]">
                                                            Match
                                                            Strength
                                                        </span>

                                                        <span className="font-semibold text-[#55604F]">
                                                            {
                                                                match.score
                                                            }
                                                            /100
                                                        </span>
                                                    </div>

                                                    <div className="h-2.5 overflow-hidden rounded-full bg-[#F4EFE6]">
                                                        <div
                                                            className={`h-full rounded-full transition-all duration-700 ${styles.progress}`}
                                                            style={{
                                                                width: `${match.score}%`,
                                                            }}
                                                        />
                                                    </div>

                                                    <p className="mt-2 text-xs text-[#8A9384]">
                                                        {
                                                            match
                                                                .confidence
                                                                .description
                                                        }
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Items */}
                                            <div className="grid lg:grid-cols-2">
                                                {/* Lost */}
                                                <div className="border-b border-[#14231B] p-5 sm:p-6 lg:border-b-0 lg:border-r">
                                                    <div className="mb-4 flex items-center justify-between">
                                                        <div>
                                                            <p className="text-xs font-bold uppercase tracking-wider text-rose-500">
                                                                Lost
                                                                Report
                                                            </p>

                                                            <h3 className="mt-1 text-lg font-bold text-[#14231B] font-display">
                                                                Your Lost
                                                                Item
                                                            </h3>
                                                        </div>

                                                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50">
                                                            <FileSearch className="h-5 w-5 text-rose-500" />
                                                        </div>
                                                    </div>

                                                    <ItemPreview
                                                        item={
                                                            match.lostItem
                                                        }
                                                        type="lost"
                                                    />

                                                    <div className="mt-5 space-y-4">
                                                        <DetailRow
                                                            icon={
                                                                MapPin
                                                            }
                                                            label="Lost Location"
                                                            value={
                                                                match
                                                                    .lostItem
                                                                    .lostLocation ||
                                                                match
                                                                    .lostItem
                                                                    .location
                                                            }
                                                        />

                                                        <DetailRow
                                                            icon={
                                                                Clock3
                                                            }
                                                            label="Lost Date"
                                                            value={formatDate(
                                                                match.lostItem
                                                            )}
                                                        />
                                                    </div>

                                                    <Link
                                                        to={`/item/lost/${match.lostItem.id}`}
                                                        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#14231B] bg-[#FBF8F1] px-4 py-3 text-sm font-semibold text-[#14231B] transition hover:border-[#14231B] hover:text-[#B93515]"
                                                    >
                                                        <Eye className="h-4 w-4" />
                                                        View Lost
                                                        Details
                                                    </Link>
                                                </div>

                                                {/* Found */}
                                                <div className="p-5 sm:p-6">
                                                    <div className="mb-4 flex items-center justify-between">
                                                        <div>
                                                            <p className="text-xs font-bold uppercase tracking-wider text-[#B93515]">
                                                                Found
                                                                Report
                                                            </p>

                                                            <h3 className="mt-1 text-lg font-bold text-[#14231B] font-display">
                                                                Potentially
                                                                Found
                                                                Item
                                                            </h3>
                                                        </div>

                                                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBE9E3]">
                                                            <ShieldCheck className="h-5 w-5 text-[#B93515]" />
                                                        </div>
                                                    </div>

                                                    <ItemPreview
                                                        item={
                                                            match.foundItem
                                                        }
                                                        type="found"
                                                    />

                                                    <div className="mt-5 space-y-4">
                                                        <DetailRow
                                                            icon={
                                                                MapPin
                                                            }
                                                            label="Found Location"
                                                            value={
                                                                match
                                                                    .foundItem
                                                                    .foundLocation ||
                                                                match
                                                                    .foundItem
                                                                    .currentLocation ||
                                                                match
                                                                    .foundItem
                                                                    .location
                                                            }
                                                        />

                                                        <DetailRow
                                                            icon={
                                                                Clock3
                                                            }
                                                            label="Found Date"
                                                            value={formatDate(
                                                                match.foundItem
                                                            )}
                                                        />
                                                    </div>

                                                    <div className="mt-5 grid gap-2 sm:grid-cols-2">
                                                        <Link
                                                            to={`/item/found/${match.foundItem.id}`}
                                                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#14231B] bg-[#FBF8F1] px-4 py-3 text-sm font-semibold text-[#14231B] transition hover:border-[#14231B] hover:text-[#B93515]"
                                                        >
                                                            <Eye className="h-4 w-4" />
                                                            View Details
                                                        </Link>

                                                        <button
                                                            onClick={() => openClaimModal(match)}
                                                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#B93515] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#9E2D11]"
                                                        >
                                                            <UserCheck className="h-4 w-4" />
                                                            Claim Item
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Score Breakdown */}
                                            <div className="border-t border-[#14231B] bg-[#F4EFE6] p-5 sm:p-6">
                                                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                                    <div>
                                                        <h4 className="font-bold text-[#14231B] font-display">
                                                            Match Analysis
                                                        </h4>

                                                        <p className="mt-1 text-xs text-[#55604F]">
                                                            Factors used
                                                            to calculate
                                                            confidence
                                                        </p>
                                                    </div>

                                                    <span className="inline-flex w-fit items-center gap-2 rounded-full bg-[#FBF8F1] px-3 py-1.5 text-xs font-semibold text-[#55604F] ring-1 ring-slate-200">
                                                        <BarChart3 className="h-3.5 w-3.5 text-[#B93515]" />
                                                        {match.score}
                                                        /100
                                                    </span>
                                                </div>

                                                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                                                    {[
                                                        [
                                                            "Category",
                                                            match
                                                                .breakdown
                                                                .category,
                                                        ],
                                                        [
                                                            "Item Details",
                                                            match
                                                                .breakdown
                                                                .name,
                                                        ],
                                                        [
                                                            "Location",
                                                            match
                                                                .breakdown
                                                                .location,
                                                        ],
                                                        [
                                                            "Date",
                                                            match
                                                                .breakdown
                                                                .date,
                                                        ],
                                                        [
                                                            "Description",
                                                            match
                                                                .breakdown
                                                                .description,
                                                        ],
                                                        [
                                                            "Photo",
                                                            match
                                                                .breakdown
                                                                .image,
                                                        ],
                                                    ].map(
                                                        ([
                                                            label,
                                                            value,
                                                        ]) => (
                                                            <div
                                                                key={
                                                                    label
                                                                }
                                                                className="rounded-xl border border-[#14231B] bg-[#FBF8F1] p-3"
                                                            >
                                                                <p className="text-[11px] font-medium text-[#8A9384]">
                                                                    {
                                                                        label
                                                                    }
                                                                </p>

                                                                <p className="mt-1 text-sm font-bold text-[#14231B]">
                                                                    +
                                                                    {
                                                                        value
                                                                    }
                                                                </p>
                                                            </div>
                                                        )
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                }
                            )}
                        </div>
                    )}
            </main>

            {/* Claim Modal */}
            {selectedMatch && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
                    <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-[#FBF8F1] shadow-2xl">
                        <div className="flex items-start justify-between border-b border-[#14231B] p-5">
                            <div>
                                <div className="flex items-center gap-2">
                                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBE9E3]">
                                        <UserCheck className="h-5 w-5 text-[#B93515]" />
                                    </div>

                                    <div>
                                        <h2 className="font-bold text-[#14231B] font-display">
                                            Claim This Item
                                        </h2>

                                        <p className="text-xs text-[#55604F]">
                                            Ownership verification
                                            required
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <button
                                onClick={closeClaimModal}
                                className="rounded-lg p-2 text-[#8A9384] transition hover:bg-[#F4EFE6] hover:text-[#14231B]"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="max-h-[85vh] overflow-y-auto p-5">
                            {/* Match confidence header */}
                            <div className="rounded-xl border border-[#14231B] bg-[#FBE9E3] p-4">
                                <div className="flex items-start gap-3">
                                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#B93515]" />
                                    <div>
                                        <p className="text-sm font-bold text-[#14231B]">Match Confidence: {selectedMatch.score}%</p>
                                        <p className="mt-1 text-xs leading-5 text-[#B93515]">
                                            Answer every question below, then click <strong>Check</strong> for an instant Groq AI ownership verdict.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Loading questions skeleton */}
                            {aiStatus === "loading-questions" && (
                                <div className="mt-5 space-y-3">
                                    <div className="flex items-center gap-2 text-sm font-medium text-[#B93515]">
                                        <RefreshCw className="h-4 w-4 animate-spin text-[#B93515]" />
                                        Groq AI is generating ownership questions...
                                    </div>
                                    {[1,2,3].map(n => (
                                        <div key={n} className="h-10 animate-pulse rounded-xl bg-[#F4EFE6]" />
                                    ))}
                                </div>
                            )}

                            {/* Questions + answer textareas */}
                            {(aiStatus === "ready" || aiStatus === "checking" || aiStatus === "done") && aiQuestions.length > 0 && (
                                <div className="mt-5 space-y-5">
                                    <div className="flex items-center gap-2">
                                        <Sparkles className="h-4 w-4 text-[#B93515]" />
                                        <p className="text-sm font-bold text-[#14231B]">Ownership Verification Questions</p>
                                        <span className="ml-auto rounded-full border border-[#B93515]/40 bg-[#FBE9E3] px-2 py-0.5 text-xs font-semibold text-[#B93515]">Groq AI</span>
                                    </div>

                                    {aiQuestions.map((question, idx) => (
                                        <div key={idx} className="rounded-xl border border-[#14231B] bg-[#F4EFE6] p-4">
                                            <label className="flex items-start gap-2 text-sm font-semibold text-[#14231B]">
                                                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#B93515] text-[10px] font-bold text-white">{idx + 1}</span>
                                                {question}
                                            </label>
                                            <textarea
                                                value={aiAnswers[idx] || ""}
                                                onChange={e => handleAnswerChange(idx, e.target.value)}
                                                rows={2}
                                                placeholder="Your answer..."
                                                disabled={aiStatus === "checking"}
                                                className="mt-3 w-full resize-none rounded-lg border border-[#14231B] bg-[#FBF8F1] px-3 py-2.5 text-sm text-[#14231B] outline-none transition placeholder:text-[#8A9384] focus:border-[#B93515] focus:ring-4 focus:ring-[#B93515]/20 disabled:opacity-60"
                                            />
                                        </div>
                                    ))}

                                    {/* Check button */}
                                    <button
                                        type="button"
                                        onClick={runCheck}
                                        disabled={aiStatus === "checking" || !aiAnswers.some(a => a.trim())}
                                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#14231B] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#23382D] disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {aiStatus === "checking" ? (
                                            <><RefreshCw className="h-4 w-4 animate-spin" /> Checking...</>
                                        ) : (
                                            <><Sparkles className="h-4 w-4" /> Check</>
                                        )}
                                    </button>

                                    {/* Groq AI result */}
                                    {aiStatus === "done" && aiResult && (
                                        <div className={`rounded-2xl border p-4 ${
                                            aiResult.verdict === "Verified Match" ? "border-emerald-200 bg-emerald-50"
                                            : aiResult.verdict === "Likely Mismatch" ? "border-rose-200 bg-rose-50"
                                            : "border-amber-200 bg-amber-50"
                                        }`}>
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <Sparkles className={`h-4 w-4 ${
                                                        aiResult.verdict === "Verified Match" ? "text-emerald-600"
                                                        : aiResult.verdict === "Likely Mismatch" ? "text-rose-600"
                                                        : "text-amber-600"
                                                    }`} />
                                                    <p className="text-sm font-bold text-[#14231B] font-display">Groq AI Verdict</p>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    {aiResult.score != null && (
                                                        <span className="rounded-full border border-[#14231B] bg-[#FBF8F1] px-2.5 py-0.5 text-xs font-bold text-[#14231B] shadow-sm">
                                                            {aiResult.score}% match
                                                        </span>
                                                    )}
                                                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                                                        aiResult.verdict === "Verified Match" ? "border-emerald-300 bg-emerald-100 text-emerald-800"
                                                        : aiResult.verdict === "Likely Mismatch" ? "border-rose-300 bg-rose-100 text-rose-800"
                                                        : "border-amber-300 bg-amber-100 text-amber-800"
                                                    }`}>{aiResult.verdict}</span>
                                                </div>
                                            </div>
                                            {aiResult.reasoning && <p className="mt-2 text-xs leading-5 text-[#14231B]">{aiResult.reasoning}</p>}
                                            {aiResult.matchingPoints?.length > 0 && (
                                                <div className="mt-3">
                                                    <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Matching Evidence</p>
                                                    <ul className="mt-1 space-y-1">
                                                        {aiResult.matchingPoints.map((pt,i) => (
                                                            <li key={i} className="flex items-start gap-1.5 text-xs text-[#14231B]"><span className="text-emerald-500">✓</span>{pt}</li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}
                                            {aiResult.conflictingPoints?.length > 0 && (
                                                <div className="mt-3">
                                                    <p className="text-xs font-bold uppercase tracking-wide text-rose-700">Missing / Conflicting</p>
                                                    <ul className="mt-1 space-y-1">
                                                        {aiResult.conflictingPoints.map((pt,i) => (
                                                            <li key={i} className="flex items-start gap-1.5 text-xs text-[#14231B]"><span className="text-rose-500">✗</span>{pt}</li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Action buttons */}
                            <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                                <button onClick={closeClaimModal} className="rounded-xl border border-[#14231B] px-5 py-3 text-sm font-semibold text-[#14231B] transition hover:bg-[#F4EFE6]">
                                    Cancel
                                </button>
                                <button
                                    onClick={submitClaim}
                                    disabled={claimLoading || aiStatus === "loading-questions" || aiStatus === "checking"}
                                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#B93515] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#9E2D11] disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    {claimLoading ? (<><RefreshCw className="h-4 w-4 animate-spin" />Submitting...</>) : (<><ShieldCheck className="h-4 w-4" />Submit Claim</>)}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
