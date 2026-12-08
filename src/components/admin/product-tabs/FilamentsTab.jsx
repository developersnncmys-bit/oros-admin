
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";

import { getFilaments } from "@/api/filament.api";
import {
    getProductById,
    setProductFilaments,
    updateProduct
} from "@/api/product.api";
import { extractList } from "@/utils/extractList";
import { showToast } from "@/store/useToastStore";

export default function FilamentsTab({ productId, onClose }) {
    const [filaments, setFilaments] = useState([]);
    const [selected, setSelected] = useState(new Set());

    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState("");

    // Dual-colour settings
    const [allowDualColor, setAllowDualColor] = useState(false);
    const [combos, setCombos] = useState([]);

    // Four independent fields
    const [newPrimaryPartName, setNewPrimaryPartName] = useState("");
    const [newPrimary, setNewPrimary] = useState("");

    const [newSecondaryPartName, setNewSecondaryPartName] = useState("");
    const [newSecondary, setNewSecondary] = useState("");

    const [combosSaving, setCombosSaving] = useState(false);
    const [combosError, setCombosError] = useState("");

    // Load filaments and product details
    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            setIsLoading(true);
            setError("");

            try {
                const [filamentsRes, productRes] = await Promise.all([
                    getFilaments(),
                    getProductById(productId)
                ]);

                if (cancelled) return;

                const list = extractList(filamentsRes?.data, [
                    "filaments",
                    "filament"
                ]);

                setFilaments(list);

                const productDoc =
                    productRes?.data?.product || productRes?.data || {};

                const currentFilaments = productDoc.filaments || [];

                setSelected(
                    new Set(
                        currentFilaments.map((f) =>
                            typeof f === "object" ? f._id : f
                        )
                    )
                );

                setAllowDualColor(!!productDoc.allowDualColor);

                setCombos(
                    (productDoc.allowedColorCombos || []).map((pair) => ({
                        primaryPartName: pair.primaryPartName || "",
                        primary:
                            typeof pair.primary === "object"
                                ? pair.primary?._id
                                : pair.primary,
                        secondaryPartName: pair.secondaryPartName || "",
                        secondary:
                            typeof pair.secondary === "object"
                                ? pair.secondary?._id
                                : pair.secondary
                    }))
                );
            } catch (err) {
                if (!cancelled) {
                    setError(err.message || "Failed to load filaments");
                }
            } finally {
                if (!cancelled) {
                    setIsLoading(false);
                }
            }
        };

        if (productId) load();

        return () => {
            cancelled = true;
        };
    }, [productId]);

    // Toggle filament selection
    const toggle = (id) => {
        setSelected((prev) => {
            const next = new Set(prev);

            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }

            return next;
        });
    };

    // Colours belonging to selected filaments
    const availableColors = useMemo(() => {
        const list = [];

        filaments
            .filter((f) => selected.has(f._id))
            .forEach((f) => {
                (f.colors || []).forEach((c) => {
                    list.push({
                        id: c._id,
                        name: c.name,
                        hex: c.hex,
                        filamentId: f._id,
                        filamentName: f.name
                    });
                });
            });

        return list;
    }, [filaments, selected]);

    // Keep both colours within the same filament
    const primaryFilamentId = useMemo(() => {
        if (!newPrimary) return null;

        return (
            availableColors.find((c) => c.id === newPrimary)?.filamentId ||
            null
        );
    }, [availableColors, newPrimary]);

    const secondaryChoices = useMemo(() => {
        if (!primaryFilamentId) return availableColors;

        return availableColors.filter(
            (c) => c.filamentId === primaryFilamentId
        );
    }, [availableColors, primaryFilamentId]);

    // Clear secondary colour if it no longer belongs to the primary filament
    useEffect(() => {
        if (!newSecondary || !primaryFilamentId) return;

        const secondaryColor = availableColors.find(
            (c) => c.id === newSecondary
        );

        if (
            secondaryColor &&
            secondaryColor.filamentId !== primaryFilamentId
        ) {
            setNewSecondary("");
        }
    }, [availableColors, newSecondary, primaryFilamentId]);

    // Colour lookup for displaying saved combinations
    const colorById = useMemo(() => {
        const map = new Map();

        filaments.forEach((f) => {
            (f.colors || []).forEach((c) => {
                map.set(c._id, {
                    id: c._id,
                    name: c.name,
                    hex: c.hex,
                    filamentName: f.name
                });
            });
        });

        return map;
    }, [filaments]);

    // Add a new primary-secondary combination.
    // Part names are required (they label the pickers on the storefront);
    // colours are optional — leave them blank to let the customer pick any
    // colour for that part.
    const addPair = () => {
        setCombosError("");

        const primaryPartName = newPrimaryPartName.trim();
        const secondaryPartName = newSecondaryPartName.trim();

        if (!primaryPartName || !secondaryPartName) {
            setCombosError("Enter both Primary and Secondary part names.");
            return;
        }

        if (newPrimary && newSecondary && newPrimary === newSecondary) {
            setCombosError(
                "Primary and Secondary colours must be different."
            );
            return;
        }

        const duplicate = combos.some(
            (pair) =>
                pair.primaryPartName.toLowerCase() ===
                    primaryPartName.toLowerCase() &&
                (pair.primary || "") === (newPrimary || "") &&
                pair.secondaryPartName.toLowerCase() ===
                    secondaryPartName.toLowerCase() &&
                (pair.secondary || "") === (newSecondary || "")
        );

        if (duplicate) {
            setCombosError("This combination already exists.");
            return;
        }

        setCombos((prev) => [
            ...prev,
            {
                primaryPartName,
                primary: newPrimary || null,
                secondaryPartName,
                secondary: newSecondary || null
            }
        ]);

        // Reset all four fields
        setNewPrimaryPartName("");
        setNewPrimary("");
        setNewSecondaryPartName("");
        setNewSecondary("");
    };

    // Remove a saved combination
    const removePair = (idx) => {
        setCombos((prev) => prev.filter((_, i) => i !== idx));
    };

    // Save combinations
    const saveCombos = async () => {
        setCombosSaving(true);
        setCombosError("");

        try {
            await updateProduct(productId, {
                allowedColorCombos: combos
            });

            showToast("Colour combinations saved successfully.");
        } catch (err) {
            setCombosError(
                err.message || "Failed to save colour combinations."
            );

            showToast(
                err.message || "Failed to save colour combinations.",
                { tone: "error" }
            );
        } finally {
            setCombosSaving(false);
        }
    };

    // Save selected filaments
    const handleSave = async () => {
        setIsSaving(true);
        setError("");

        try {
            await setProductFilaments(productId, Array.from(selected));

            showToast("Filaments saved successfully.");
        } catch (err) {
            setError(err.message || "Failed to save filaments.");

            showToast(err.message || "Failed to save filaments.", {
                tone: "error"
            });
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) {
        return (
            <p className="py-6 text-center text-sm text-text-muted">
                Loading filaments...
            </p>
        );
    }

    if (!filaments.length) {
        return (
            <div className="rounded-xl border border-dashed border-border p-6 text-center">
                <p className="mb-2 text-sm text-text">
                    No filaments in the catalog yet.
                </p>

                <Link
                    href="/dashboard/filaments"
                    className="text-xs font-bold text-accent hover:underline"
                >
                    Open the Filaments page to add some →
                </Link>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            {/* Filament selection */}
            <div>
                <p className="mb-3 text-xs text-text-muted">
                    Tick each filament this product can be made in.
                    Customers will see those filaments and their in-stock
                    colours on the product page.
                </p>

                <div className="grid grid-cols-2 gap-1.5">
                    {filaments.map((filament) => {
                        const colorCount = filament.colors?.length || 0;

                        const inStock = (filament.colors || []).filter(
                            (c) => c.stock > 0
                        ).length;

                        const checked = selected.has(filament._id);

                        return (
                            <label
                                key={filament._id}
                                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 transition ${
                                    checked
                                        ? "border-accent bg-accent/5"
                                        : "border-border bg-card hover:border-accent/40"
                                }`}
                            >
                                <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggle(filament._id)}
                                    className="h-3.5 w-3.5 shrink-0"
                                />

                                <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold leading-tight text-text">
                                            {filament.name}

                                            <span className="ml-1 text-[11px] font-normal text-text-muted">
                                                {filament.type}
                                            </span>
                                        </p>

                                        <p className="text-[10px] leading-tight text-text-muted">
                                            {inStock}/{colorCount} ·{" "}
                                            {filament.priceDelta > 0 &&
                                                `+₹${filament.priceDelta}`}

                                            {filament.priceDelta > 0 &&
                                                filament.priceMultiplier !== 1 &&
                                                " · "}

                                            {filament.priceMultiplier !== 1 &&
                                                `×${filament.priceMultiplier}`}

                                            {filament.priceDelta === 0 &&
                                                filament.priceMultiplier === 1 &&
                                                "base price"}
                                        </p>
                                    </div>

                                    <div className="flex shrink-0 -space-x-1">
                                        {(filament.colors || [])
                                            .slice(0, 5)
                                            .map((color) => (
                                                <span
                                                    key={color._id}
                                                    className={`block h-4 w-4 rounded-full border-2 border-card ${
                                                        color.stock <= 0
                                                            ? "opacity-30"
                                                            : ""
                                                    }`}
                                                    style={{
                                                        background: color.hex
                                                    }}
                                                    title={
                                                        color.stock > 0
                                                            ? color.name
                                                            : `${color.name} — OOS`
                                                    }
                                                />
                                            ))}

                                        {colorCount > 5 && (
                                            <span className="ml-1 flex h-4 items-center text-[9px] font-bold text-text-muted">
                                                +{colorCount - 5}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </label>
                        );
                    })}
                </div>

                {error && (
                    <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
                        {error}
                    </p>
                )}

                <div className="mt-3 flex items-center justify-between gap-3">
                    <p className="text-xs text-text-muted">
                        {selected.size} filament
                        {selected.size === 1 ? "" : "s"} selected
                    </p>

                    <button
                        onClick={handleSave}
                        disabled={isSaving}
                        className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-dark disabled:opacity-70"
                    >
                        {isSaving ? "Saving..." : "Save filaments"}
                    </button>
                </div>
            </div>

            {/* Dual-colour combination manager */}
            {allowDualColor && (
                <div className="space-y-4 rounded-xl border border-border bg-card p-4">
                    <div>
                        <h3 className="text-sm font-semibold text-text">
                            Dual Colour Combinations{" "}
                            <span className="font-normal text-text-muted">
                                (optional)
                            </span>
                        </h3>

                        <p className="mt-1 text-xs text-text-muted">
                            Leave this empty to let customers pick any two
                            colours from the selected filament on the
                            storefront. Add specific combinations here only
                            if you want to restrict which Primary + Secondary
                            pairs are allowed.
                        </p>
                    </div>

                    {/* Primary part */}
                    <div className="space-y-2">
                        <p className="text-xs font-semibold text-text">
                            Primary Part
                        </p>

                        <input
                            type="text"
                            value={newPrimaryPartName}
                            onChange={(e) =>
                                setNewPrimaryPartName(e.target.value)
                            }
                            placeholder="Primary part name (e.g. Body)"
                            className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-text outline-none focus:border-accent"
                        />

                        <select
                            value={newPrimary}
                            onChange={(e) => {
                                setNewPrimary(e.target.value);
                                setNewSecondary("");
                            }}
                            className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-text"
                        >
                            <option value="">
                                Primary Colour (optional — any)
                            </option>

                            {availableColors.map((color) => (
                                <option key={color.id} value={color.id}>
                                    {color.name} · {color.filamentName}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Secondary part */}
                    <div className="space-y-2">
                        <p className="text-xs font-semibold text-text">
                            Secondary Part
                        </p>

                        <input
                            type="text"
                            value={newSecondaryPartName}
                            onChange={(e) =>
                                setNewSecondaryPartName(e.target.value)
                            }
                            placeholder="Secondary part name (e.g. Handle)"
                            className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-text outline-none focus:border-accent"
                        />

                        <select
                            value={newSecondary}
                            onChange={(e) =>
                                setNewSecondary(e.target.value)
                            }
                            className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-text"
                        >
                            <option value="">
                                Secondary Colour (optional — any)
                            </option>

                            {secondaryChoices
                                .filter((c) => c.id !== newPrimary)
                                .map((color) => (
                                    <option key={color.id} value={color.id}>
                                        {color.name} · {color.filamentName}
                                    </option>
                                ))}
                        </select>
                    </div>

                    {/* Add combination */}
                    <button
                        type="button"
                        onClick={addPair}
                        disabled={!availableColors.length}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <Plus size={16} />
                        Add Combination
                    </button>

                    {combosError && (
                        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
                            {combosError}
                        </p>
                    )}

                    {/* Saved combinations */}
                    {combos.length > 0 && (
                        <div className="space-y-2">
                            <p className="text-xs font-semibold text-text">
                                Added Combinations ({combos.length})
                            </p>

                            {combos.map((pair, index) => {
                                const primaryColor = colorById.get(
                                    pair.primary
                                );

                                const secondaryColor = colorById.get(
                                    pair.secondary
                                );

                                return (
                                    <div
                                        key={`${pair.primary}-${pair.secondary}-${index}`}
                                        className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
                                    >
                                        <div className="min-w-0 flex-1 space-y-2">
                                            {/* Primary display */}
                                            <div className="flex items-center gap-2">
                                                <span
                                                    className={`h-4 w-4 shrink-0 rounded-full border border-border ${
                                                        pair.primary
                                                            ? ""
                                                            : "bg-[conic-gradient(red,yellow,lime,aqua,blue,magenta,red)]"
                                                    }`}
                                                    style={
                                                        pair.primary
                                                            ? {
                                                                  background:
                                                                      primaryColor?.hex ||
                                                                      "#ccc"
                                                              }
                                                            : undefined
                                                    }
                                                />

                                                <div className="min-w-0">
                                                    <p className="text-[10px] text-text-muted">
                                                        Primary ·{" "}
                                                        {pair.primaryPartName}
                                                    </p>

                                                    <p className="truncate text-xs font-semibold text-text">
                                                        {pair.primary
                                                            ? primaryColor?.name ||
                                                              "Unknown colour"
                                                            : "Any colour"}
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Secondary display */}
                                            <div className="flex items-center gap-2">
                                                <span
                                                    className={`h-4 w-4 shrink-0 rounded-full border border-border ${
                                                        pair.secondary
                                                            ? ""
                                                            : "bg-[conic-gradient(red,yellow,lime,aqua,blue,magenta,red)]"
                                                    }`}
                                                    style={
                                                        pair.secondary
                                                            ? {
                                                                  background:
                                                                      secondaryColor?.hex ||
                                                                      "#ccc"
                                                              }
                                                            : undefined
                                                    }
                                                />

                                                <div className="min-w-0">
                                                    <p className="text-[10px] text-text-muted">
                                                        Secondary ·{" "}
                                                        {pair.secondaryPartName}
                                                    </p>

                                                    <p className="truncate text-xs font-semibold text-text">
                                                        {pair.secondary
                                                            ? secondaryColor?.name ||
                                                              "Unknown colour"
                                                            : "Any colour"}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => removePair(index)}
                                            className="shrink-0 rounded-lg p-2 text-red-500 transition hover:bg-red-50"
                                            aria-label="Remove combination"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {/* Save combinations */}
                    <div className="flex justify-end border-t border-border pt-3">
                        <button
                            type="button"
                            onClick={saveCombos}
                            disabled={combosSaving}
                            className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-dark disabled:opacity-70"
                        >
                            {combosSaving
                                ? "Saving..."
                                : "Save Colour Combinations"}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
