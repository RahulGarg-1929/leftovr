/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useState, useEffect } from "react";
import {
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  ChefHat,
  Loader2,
  Package,
  Sparkles,
  Camera,
  Keyboard,
  FlaskConical,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import useFetch from "@/hooks/use-fetch";
import {
  getPantryItems,
  deletePantryItem,
  updatePantryItem,
} from "@/actions/pantry.actions";
import { toast } from "sonner";
import AddToPantryModal from "@/components/AddToPantryModal";
import PricingModal from "@/components/PricingModal";
import ExpiryBadge, { CARD_ACCENT } from "@/components/ExpiryBadge";
import UseItUpPanel from "@/components/UseItUpPanel";
import OnboardingTip from "@/components/OnboardingTip";
import UsageMeter from "@/components/UsageMeter";
import { addSamplePantry, removeSamplePantry } from "@/actions/onboarding.actions";
import {
  expiryStatus,
  groupByUrgency,
  localDateString,
  sortByExpiry,
} from "@/lib/expiry";

export default function PantryPage() {
  const [items, setItems] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editValues, setEditValues] = useState({
    name: "",
    quantity: "",
    expiresAt: "",
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState("scan");

  const openModal = (tab = "scan") => {
    setModalTab(tab);
    setIsModalOpen(true);
  };

  // Fetch pantry items
  const {
    loading: loadingItems,
    data: itemsData,
    fn: fetchItems,
  } = useFetch(getPantryItems);

  // Delete item
  const { loading: deleting, fn: deleteItem } = useFetch(deletePantryItem);

  // Update item
  const { loading: updating, fn: updateItem } = useFetch(updatePantryItem);

  // Sample pantry for trying the app without a photo (no AI, no credits)
  const { loading: addingSample, fn: addSample } = useFetch(addSamplePantry);
  const { loading: removingSample, fn: removeSample } = useFetch(removeSamplePantry);

  // Load items on mount
  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  // Update items when data arrives
  useEffect(() => {
    if (itemsData?.success) {
      setItems(itemsData.items);
    }
  }, [itemsData]);

  // Items load in the browser, so this is the user's own local day
  const today = localDateString();
  const sortedItems = sortByExpiry(items, today);
  const { expired, expiringSoon } = groupByUrgency(items, today);
  const sampleCount = items.filter((item) => item.isSample).length;
  // The one-time use-by tip points at the first item that has a date
  const tipItemId = sortedItems.find((item) => item.expiresAt)?.id;

  const handleAddSample = async () => {
    const result = await addSample({ today: localDateString() });
    if (result?.success) {
      toast.success(result.message);
      fetchItems();
    }
  };

  const handleRemoveSample = async () => {
    const result = await removeSample();
    if (result?.success) {
      toast.success(result.message);
      fetchItems();
    }
  };

  // Handle delete
  const handleDelete = async (itemId) => {
    const formData = new FormData();
    formData.append("itemId", itemId);
    const result = await deleteItem(formData);
    if (result?.success) {
      toast.success("Item removed from pantry");
      fetchItems();
    }
  };

  // Start editing
  const startEdit = (item) => {
    setEditingId(item.id);
    setEditValues({
      name: item.name,
      quantity: item.quantity,
      expiresAt: item.expiresAt ?? "",
    });
  };

  // Save edit
  const saveEdit = async () => {
    const formData = new FormData();
    formData.append("itemId", editingId);
    formData.append("name", editValues.name);
    formData.append("quantity", editValues.quantity);
    formData.append("expiresAt", editValues.expiresAt);
    const result = await updateItem(formData);
    if (result?.success) {
      toast.success("Item updated successfully");
      setEditingId(null);
      fetchItems();
    }
  };

  // Cancel edit
  const cancelEdit = () => {
    setEditingId(null);
    setEditValues({ name: "", quantity: "", expiresAt: "" });
  };

  // Handle modal success (refresh items)
  const handleModalSuccess = () => {
    fetchItems();
  };

  return (
    <div className="min-h-screen bg-ink-50 pt-24 pb-16 px-4">
      <div className="container mx-auto max-w-5xl">
        {/* Header */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <Package className="w-16 h-16 text-brand-600" />
              <div>
                <h1 className="text-4xl md:text-5xl font-bold text-ink-900 tracking-tight">
                  My Pantry
                </h1>
                <p className="text-ink-600 font-light">
                  Manage your ingredients and discover what you can cook
                </p>
              </div>
            </div>

            {/* Add to Pantry Button - Desktop */}
            <Button
              onClick={() => openModal("scan")}
              className="hidden md:flex bg-primary hover:bg-primary-hover text-white gap-2"
              size="lg"
            >
              <Plus className="w-5 h-5" />
              Add to Pantry
            </Button>
          </div>

          {/* Add to Pantry Button - Mobile (Full Width) */}
          <Button
            onClick={() => openModal("scan")}
            className="md:hidden w-full bg-primary hover:bg-primary-hover text-white gap-2 mb-4"
            size="lg"
          >
            <Plus className="w-5 h-5" />
            Add to Pantry
          </Button>

          {/* How much of the plan is left */}
          {itemsData?.usage && <UsageMeter usage={itemsData.usage} />}
        </div>

        {/* Sample pantry notice, with a one-click way out */}
        {!loadingItems && sampleCount > 0 && (
          <div className="animate-rise mb-6 flex flex-col sm:flex-row sm:items-center gap-3 rounded-3xl border border-saffron-400/70 bg-saffron-400/10 p-4">
            <div className="flex flex-1 items-start gap-3">
              <FlaskConical className="mt-0.5 size-5 shrink-0 text-ink-900" aria-hidden="true" />
              <p className="text-sm text-ink-700">
                <span className="font-bold text-ink-900">You&apos;re trying a sample pantry.</span>{" "}
                Explore freely: a few items are close to their date, so you can see
                how Leftovr helps you use them up. Remove them when you add your own food.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRemoveSample}
              disabled={removingSample}
              className="shrink-0 rounded-full border-ink-300 bg-surface gap-2"
            >
              {removingSample ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              Remove {sampleCount} sample {sampleCount === 1 ? "item" : "items"}
            </Button>
          </div>
        )}

        {/* "Use it up" alert for food that is about to go off */}
        {!loadingItems && (
          <UseItUpPanel expiringSoon={expiringSoon} expired={expired} />
        )}

        {/* Quick Action Card - Find Recipes */}
        {items.length > 0 && (
          <Link href="/pantry/recipes" className="block mb-8">
            <div className="bg-linear-to-br from-forest-800 via-forest-700 to-forest-600 text-white p-6 rounded-3xl shadow-lg shadow-forest-900/20 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer group">
              <div className="flex items-center gap-4">
                <div className="bg-white/15 p-3 rounded-2xl border border-white/25 group-hover:bg-saffron-400 group-hover:text-forest-950 group-hover:-rotate-6 transition-all duration-300">
                  <ChefHat className="w-8 h-8" />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-xl mb-1">
                    What Can I Cook Today?
                  </h3>
                  <p className="text-white/80 text-sm font-light">
                    Get AI-powered recipe suggestions from your {items.length}{" "}
                    ingredients
                  </p>
                </div>
                <div className="hidden sm:block">
                  <Badge className="bg-saffron-400 text-forest-950 border-none font-bold uppercase tracking-wide">
                    {items.length} items
                  </Badge>
                </div>
              </div>
            </div>
          </Link>
        )}

        {/* Loading State */}
        {loadingItems && (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-12 h-12 text-brand-600 animate-spin mb-4" />
            <p className="text-ink-500">Loading your pantry...</p>
          </div>
        )}

        {/* Pantry Items Grid */}
        {!loadingItems && items.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-ink-900">
                Your Ingredients
              </h2>
              <Badge
                variant="outline"
                className="text-ink-700 border border-ink-300 font-semibold"
              >
                {items.length} {items.length === 1 ? "item" : "items"}
              </Badge>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sortedItems.map((item) => (
                <div
                  key={item.id}
                  className={`bg-surface p-5 rounded-2xl border border-ink-200 hover:border-brand-300 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 ${
                    CARD_ACCENT[expiryStatus(item.expiresAt, today).status] ?? ""
                  }`}
                >
                  {editingId === item.id ? (
                    // Edit Mode
                    <div className="space-y-3">
                      <input
                        type="text"
                        value={editValues.name}
                        onChange={(e) =>
                          setEditValues({ ...editValues, name: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-surface text-ink-900 border-2 border-ink-200 focus:outline-none focus:border-brand-500 text-sm"
                        placeholder="Ingredient name"
                      />
                      <input
                        type="text"
                        value={editValues.quantity}
                        onChange={(e) =>
                          setEditValues({
                            ...editValues,
                            quantity: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-surface text-ink-900 border-2 border-ink-200 focus:outline-none focus:border-brand-500 text-sm"
                        placeholder="Quantity"
                      />
                      <label className="block">
                        <span className="block text-xs font-medium text-ink-600 mb-1">
                          Use by (optional)
                        </span>
                        <div className="flex gap-2">
                          <input
                            type="date"
                            value={editValues.expiresAt}
                            onChange={(e) =>
                              setEditValues({
                                ...editValues,
                                expiresAt: e.target.value,
                              })
                            }
                            className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-surface text-ink-900 border-2 border-ink-200 focus:outline-none focus:border-brand-500 text-sm"
                          />
                          {editValues.expiresAt && (
                            <button
                              type="button"
                              onClick={() =>
                                setEditValues({ ...editValues, expiresAt: "" })
                              }
                              className="px-3 rounded-xl text-xs text-ink-500 hover:text-ink-900 hover:bg-ink-100"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </label>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={saveEdit}
                          disabled={updating}
                          className="flex-1 bg-primary hover:bg-primary-hover text-primary-foreground"
                        >
                          {updating ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Check className="w-4 h-4" />
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={cancelEdit}
                          disabled={updating}
                          className="flex-1 border-2 border-ink-300 bg-transparent hover:border-ink-900 hover:bg-ink-900 hover:text-ink-50"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    // View Mode
                    <div>
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <h3 className="font-bold text-lg text-ink-900 mb-1">
                            {item.name}
                          </h3>
                          <p className="text-ink-500 text-sm font-light">
                            {item.quantity}
                          </p>
                        </div>
                        <div className="flex gap-1">
                          <button
                            onClick={() => startEdit(item)}
                            aria-label={`Edit ${item.name}`}
                            className="p-2 rounded-lg transition-all text-ink-500 hover:bg-brand-100 hover:text-brand-700"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(item.id)}
                            aria-label={`Remove ${item.name}`}
                            disabled={deleting}
                            className="p-2 rounded-lg transition-all text-ink-500 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {item.id === tipItemId ? (
                          <OnboardingTip
                            id="use-by-dates"
                            title="Use-by dates"
                            text="We fill these in from how long food usually keeps. Tap the pencil to change one. Food close to its date gets cooked first in your recipe ideas."
                          >
                            <ExpiryBadge expiresAt={item.expiresAt} today={today} />
                          </OnboardingTip>
                        ) : (
                          <ExpiryBadge
                            expiresAt={item.expiresAt}
                            today={today}
                            onAddDate={() => startEdit(item)}
                          />
                        )}
                        <span className="text-xs text-ink-400">
                          Added {new Date(item.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty State: three easy ways in */}
        {!loadingItems && itemsData?.success && items.length === 0 && (
          <div className="animate-rise rounded-3xl border-2 border-dashed border-ink-300 bg-surface p-8 md:p-12 text-center">
            <div className="mx-auto mb-6 flex size-20 items-center justify-center rounded-full border-2 border-brand-200 bg-brand-50 -rotate-6">
              <Package className="size-10 text-brand-600" />
            </div>
            <h2 className="mb-2 text-2xl md:text-3xl font-bold text-ink-900">
              Let&apos;s fill your pantry
            </h2>
            <p className="mx-auto mb-8 max-w-lg font-light text-ink-600">
              Tell Leftovr what&apos;s in your kitchen and it suggests recipes that
              use it up before it goes off. Pick whichever is easiest:
            </p>

            <div className="mx-auto grid max-w-3xl gap-4 text-left sm:grid-cols-3">
              <EmptyOption
                icon={Camera}
                title="Snap your fridge"
                text="Take a photo and AI lists the food for you."
                action="Scan a photo"
                primary
                onClick={() => openModal("scan")}
              />
              <EmptyOption
                icon={Keyboard}
                title="Type it in"
                text="Add items one by one. We fill in use-by dates."
                action="Add manually"
                onClick={() => openModal("manual")}
              />
              <EmptyOption
                icon={FlaskConical}
                title="Just looking?"
                text="Load 10 everyday items to try it out. Uses no AI credits."
                action="Try a sample pantry"
                loading={addingSample}
                onClick={handleAddSample}
              />
            </div>
          </div>
        )}
      </div>

      {/* Add to Pantry Modal */}
      <AddToPantryModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={handleModalSuccess}
        initialTab={modalTab}
      />
    </div>
  );
}

// One of the three ways to start on the empty pantry
function EmptyOption({ icon: Icon, title, text, action, onClick, primary, loading }) {
  return (
    <div
      className={`flex flex-col rounded-2xl border p-5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${
        primary
          ? "border-brand-300 bg-brand-50 hover:shadow-brand-900/10"
          : "border-ink-200 bg-surface hover:border-brand-300"
      }`}
    >
      <div
        className={`mb-3 w-fit rounded-xl p-2.5 ${
          primary ? "bg-primary text-primary-foreground" : "bg-ink-100 text-ink-700"
        }`}
      >
        <Icon className="size-5" aria-hidden="true" />
      </div>
      <h3 className="mb-1 font-bold text-ink-900">{title}</h3>
      <p className="mb-4 flex-1 text-sm font-light text-ink-600">{text}</p>
      <Button
        onClick={onClick}
        disabled={loading}
        variant={primary ? "default" : "outline"}
        className={
          primary
            ? "w-full bg-primary hover:bg-primary-hover text-primary-foreground gap-2"
            : "w-full border-ink-300 bg-surface gap-2"
        }
      >
        {loading && <Loader2 className="size-4 animate-spin" />}
        {action}
      </Button>
    </div>
  );
}
