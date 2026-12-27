package com.yourname.villagerrelations.data;

import com.yourname.villagerrelations.VillagerRelations;
import com.yourname.villagerrelations.config.VRConfig;
import com.yourname.villagerrelations.registry.MRRegistries;
import net.minecraft.entity.data.DataTracker;
import net.minecraft.entity.data.TrackedData;
import net.minecraft.entity.data.TrackedDataHandlerRegistry;
import net.minecraft.entity.passive.VillagerEntity;
import net.minecraft.nbt.NbtCompound;
import net.minecraft.nbt.NbtElement;
import net.minecraft.nbt.NbtList;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.BlockPos;

import java.util.*;

/**
 * Single source of truth for per-villager relationship state, TrackedData synchronization,
 * persistent NBT schema ("RelationshipData"), and state machine transitions (Sec. 2 & Sec. 3).
 */
public class RelationshipComponent {
    public static final String NBT_KEY = "RelationshipData";
    public static final int GIFT_LOG_CAP = 10;
    public static final int STANDING_HISTORY_CAP = 20;

    // Synced TrackedData fields registered in VillagerEntityMixin.initDataTracker (Sec. 2)
    public static final TrackedData<Integer> RELATIONSHIP_STATE =
            DataTracker.registerData(VillagerEntity.class, TrackedDataHandlerRegistry.INTEGER);
    public static final TrackedData<Integer> AFFECTION_LEVEL =
            DataTracker.registerData(VillagerEntity.class, TrackedDataHandlerRegistry.INTEGER);
    public static final TrackedData<Optional<UUID>> SPOUSE_UUID =
            DataTracker.registerData(VillagerEntity.class, TrackedDataHandlerRegistry.OPTIONAL_UUID);
    public static final TrackedData<Optional<UUID>> COURTING_UUID =
            DataTracker.registerData(VillagerEntity.class, TrackedDataHandlerRegistry.OPTIONAL_UUID);
    public static final TrackedData<Long> MARRIAGE_DAY =
            DataTracker.registerData(VillagerEntity.class, TrackedDataHandlerRegistry.LONG);
    public static final TrackedData<Integer> STANDING_SCORE =
            DataTracker.registerData(VillagerEntity.class, TrackedDataHandlerRegistry.INTEGER);
    public static final TrackedData<Long> WIDOWED_SINCE =
            DataTracker.registerData(VillagerEntity.class, TrackedDataHandlerRegistry.LONG);
    public static final TrackedData<Boolean> CEREMONY_POSE =
            DataTracker.registerData(VillagerEntity.class, TrackedDataHandlerRegistry.BOOLEAN);
    public static final TrackedData<Boolean> BED_DOUBLE_OCCUPANT =
            DataTracker.registerData(VillagerEntity.class, TrackedDataHandlerRegistry.BOOLEAN);
    public static final TrackedData<Boolean> IS_ELDER =
            DataTracker.registerData(VillagerEntity.class, TrackedDataHandlerRegistry.BOOLEAN);
    public static final TrackedData<Boolean> IS_MAYOR =
            DataTracker.registerData(VillagerEntity.class, TrackedDataHandlerRegistry.BOOLEAN);

    private static final Map<UUID, RelationshipComponent> SERVER_CACHE = new HashMap<>();

    public record GiftEntry(UUID giver, String giverName, String itemId, long day) {}
    public record StandingEntry(int delta, String reason, long day) {}

    private RelationshipState state = RelationshipState.SINGLE;
    private int affection = 0;
    private UUID spouseUuid = null;
    private UUID courtingUuid = null;
    private final Deque<GiftEntry> giftLog = new ArrayDeque<>();
    private final Map<UUID, Integer> pairAffection = new HashMap<>();
    private long marriageDay = -1L;
    private int anniversaryCount = 0;
    private int standingScore = 0;
    private final Deque<StandingEntry> standingHistory = new ArrayDeque<>();
    private long widowedSince = -1L;
    private int mourningTicksRemaining = 0;
    private boolean isElder = false;
    private boolean isMayor = false;
    private long lastInteractionDay = 0L;
    private long lastWorkRewardDay = -1L;
    private int daysIdle = 0;
    private int daysLowAffection = 0;
    private long totalTicksAlive = 0L;
    private BlockPos provisionalDoubleBedPos = null;
    private BlockPos lastGravePos = null;

    public static RelationshipComponent get(VillagerEntity villager) {
        return SERVER_CACHE.computeIfAbsent(villager.getUuid(), id -> new RelationshipComponent());
    }

    public static void clearCache() {
        SERVER_CACHE.clear();
    }

    public static void initTrackedData(DataTracker.Builder builder) {
        builder.add(RELATIONSHIP_STATE, RelationshipState.SINGLE.getOrdinalId());
        builder.add(AFFECTION_LEVEL, 0);
        builder.add(SPOUSE_UUID, Optional.empty());
        builder.add(COURTING_UUID, Optional.empty());
        builder.add(MARRIAGE_DAY, -1L);
        builder.add(STANDING_SCORE, 0);
        builder.add(WIDOWED_SINCE, -1L);
        builder.add(CEREMONY_POSE, false);
        builder.add(BED_DOUBLE_OCCUPANT, false);
        builder.add(IS_ELDER, false);
        builder.add(IS_MAYOR, false);
    }

    public void syncToTracker(VillagerEntity villager) {
        DataTracker tracker = villager.getDataTracker();
        tracker.set(RELATIONSHIP_STATE, state.getOrdinalId());
        tracker.set(AFFECTION_LEVEL, affection);
        tracker.set(SPOUSE_UUID, Optional.ofNullable(spouseUuid));
        tracker.set(COURTING_UUID, Optional.ofNullable(courtingUuid));
        tracker.set(MARRIAGE_DAY, marriageDay);
        tracker.set(STANDING_SCORE, standingScore);
        tracker.set(WIDOWED_SINCE, widowedSince);
        tracker.set(IS_ELDER, isElder);
        tracker.set(IS_MAYOR, isMayor);
    }

    // --- State Machine Transitions (Single source of truth, Sec. 3) ---

    public boolean giveGift(VillagerEntity target, VillagerEntity giverVillager, UUID giverUuid,
                            String giverName, Identifier itemId, long currentDay) {
        VRConfig cfg = VRConfig.get();
        Integer boost = cfg.gifts.get(itemId.toString());
        if (boost == null || boost <= 0) {
            return false;
        }
        if (state == RelationshipState.MARRIED || state == RelationshipState.WIDOWED) {
            return false;
        }
        if (cfg.standing.minStandingToCourt > 0 && standingScore < cfg.standing.minStandingToCourt) {
            return false;
        }

        // Track per-UUID-pair affection so re-courtship after divorce starts fresh (Sec. 7.2)
        int pairVal = Math.min(100, pairAffection.getOrDefault(giverUuid, 0) + boost);
        pairAffection.put(giverUuid, pairVal);
        this.affection = pairVal;
        this.lastInteractionDay = currentDay;

        giftLog.addFirst(new GiftEntry(giverUuid, giverName, itemId.toString(), currentDay));
        while (giftLog.size() > GIFT_LOG_CAP) {
            giftLog.removeLast();
        }

        if (giverVillager != null && areAdultsAndNotRelated(target, giverVillager)) {
            RelationshipComponent giverComp = get(giverVillager);
            giverComp.pairAffection.put(target.getUuid(), pairVal);
            giverComp.affection = pairVal;
            giverComp.lastInteractionDay = currentDay;

            if (state == RelationshipState.SINGLE && giverComp.state == RelationshipState.SINGLE
                    && pairVal >= cfg.affection.courtingThreshold) {
                transitionToCourting(target, giverVillager, giverComp);
            } else if ((state == RelationshipState.COURTING || state == RelationshipState.SINGLE)
                    && pairVal >= cfg.affection.engagementThreshold) {
                this.courtingUuid = giverVillager.getUuid();
                giverComp.courtingUuid = target.getUuid();
            }
            giverComp.syncToTracker(giverVillager);
        }

        syncToTracker(target);
        return true;
    }

    public boolean tryPropose(VillagerEntity a, VillagerEntity b) {
        VRConfig cfg = VRConfig.get();
        RelationshipComponent ca = get(a);
        RelationshipComponent cb = get(b);
        if ((ca.state != RelationshipState.COURTING && ca.state != RelationshipState.SINGLE)
                || (cb.state != RelationshipState.COURTING && cb.state != RelationshipState.SINGLE)) {
            return false;
        }
        if (ca.affection < cfg.affection.engagementThreshold) {
            return false;
        }
        if (!areAdultsAndNotRelated(a, b)) {
            return false;
        }
        ca.state = RelationshipState.ENGAGED;
        cb.state = RelationshipState.ENGAGED;
        ca.courtingUuid = b.getUuid();
        cb.courtingUuid = a.getUuid();
        ca.syncToTracker(a);
        cb.syncToTracker(b);
        return true;
    }

    private void transitionToCourting(VillagerEntity target, VillagerEntity partner, RelationshipComponent partnerComp) {
        this.state = RelationshipState.COURTING;
        this.courtingUuid = partner.getUuid();
        partnerComp.state = RelationshipState.COURTING;
        partnerComp.courtingUuid = target.getUuid();
    }

    public static void marry(VillagerEntity a, VillagerEntity b, long worldDay,
                             int ringStandingBonus, ServerPlayerEntity initiator) {
        RelationshipComponent ca = get(a);
        RelationshipComponent cb = get(b);

        ca.state = RelationshipState.MARRIED;
        cb.state = RelationshipState.MARRIED;
        ca.spouseUuid = b.getUuid();
        cb.spouseUuid = a.getUuid();
        ca.courtingUuid = null;
        cb.courtingUuid = null;
        ca.marriageDay = worldDay;
        cb.marriageDay = worldDay;
        ca.widowedSince = -1L;
        cb.widowedSince = -1L;
        ca.daysLowAffection = 0;
        cb.daysLowAffection = 0;
        ca.affection = Math.max(ca.affection, 85);
        cb.affection = Math.max(cb.affection, 85);

        int bonus = VRConfig.get().standing.marriageBonus + ringStandingBonus;
        ca.adjustStanding(bonus, "Marriage ceremony", worldDay);
        cb.adjustStanding(bonus, "Marriage ceremony", worldDay);

        ca.syncToTracker(a);
        cb.syncToTracker(b);

        if (initiator != null) {
            MRRegistries.FIRST_WEDDING_CRITERION.trigger(initiator);
        }
    }

    public static void divorce(VillagerEntity a, VillagerEntity b, long worldDay, String reason) {
        RelationshipComponent ca = get(a);
        RelationshipComponent cb = get(b);
        VRConfig cfg = VRConfig.get();

        ca.state = RelationshipState.SINGLE;
        cb.state = RelationshipState.SINGLE;
        ca.spouseUuid = null;
        cb.spouseUuid = null;
        ca.courtingUuid = null;
        cb.courtingUuid = null;

        // Per-pair affection reset to 0 so future re-courtship starts fresh (Sec. 7.2)
        ca.pairAffection.remove(b.getUuid());
        cb.pairAffection.remove(a.getUuid());
        ca.affection = 0;
        cb.affection = 0;
        ca.daysLowAffection = 0;
        cb.daysLowAffection = 0;

        String note = (reason == null || reason.isBlank()) ? "Divorce" : "Divorce: " + reason;
        ca.adjustStanding(-cfg.divorce.standingPenalty, note, worldDay);
        cb.adjustStanding(-cfg.divorce.standingPenalty, note, worldDay);

        // Family tree parent/child links are intentionally preserved in villagergender (Sec. 7.2)
        ca.syncToTracker(a);
        cb.syncToTracker(b);
    }

    public void onSpouseDied(VillagerEntity survivor, long worldDay, BlockPos gravePos) {
        this.state = RelationshipState.WIDOWED;
        this.spouseUuid = null;
        this.courtingUuid = null;
        this.widowedSince = worldDay;
        this.mourningTicksRemaining = VRConfig.get().mourning.durationTicks;
        this.lastGravePos = gravePos;
        syncToTracker(survivor);
    }

    public void tickDaily(VillagerEntity self, ServerWorld world, long currentDay) {
        VRConfig cfg = VRConfig.get();

        // Mourning countdown (Sec. 14.3)
        if (state == RelationshipState.WIDOWED) {
            if (mourningTicksRemaining > 0) {
                mourningTicksRemaining = Math.max(0, mourningTicksRemaining - 24000);
            }
            if (mourningTicksRemaining == 0) {
                state = RelationshipState.SINGLE;
                widowedSince = -1L;
                lastGravePos = null;
                syncToTracker(self);
            }
        }

        // Affection decay if inactive for N days (Sec. 3)
        if (state == RelationshipState.COURTING || state == RelationshipState.MARRIED) {
            if (currentDay - lastInteractionDay >= cfg.affection.inactivityDaysBeforeDecay) {
                affection = Math.max(0, affection - cfg.affection.decayPerDayIfInactive);
                if (spouseUuid != null) {
                    pairAffection.put(spouseUuid, affection);
                }
            }
        }

        // Auto-divorce check if married & affection < lowAffectionThreshold for N days (Sec. 7.1)
        if (state == RelationshipState.MARRIED && affection < cfg.divorce.lowAffectionThreshold) {
            daysLowAffection++;
            if (daysLowAffection >= cfg.divorce.daysBeforeAutoDivorce && spouseUuid != null) {
                var spouseEntity = world.getEntity(spouseUuid);
                if (spouseEntity instanceof VillagerEntity spouse) {
                    divorce(self, spouse, currentDay, "Low affection");
                }
            }
        } else {
            daysLowAffection = 0;
        }

        // Idle profession penalty (Sec. 13.1)
        if (self.getVillagerData().getProfession().id().equals("minecraft:none")) {
            daysIdle++;
            if (daysIdle >= 3) {
                adjustStanding(-cfg.standing.idleDailyPenalty, "Unassigned profession", currentDay);
            }
        } else {
            daysIdle = 0;
        }

        syncToTracker(self);
    }

    public void tickMourning(VillagerEntity self) {
        totalTicksAlive++;
        if (state == RelationshipState.WIDOWED && mourningTicksRemaining > 0) {
            mourningTicksRemaining--;
            if (mourningTicksRemaining == 0) {
                state = RelationshipState.SINGLE;
                widowedSince = -1L;
                lastGravePos = null;
                syncToTracker(self);
            }
        }
    }

    public void adjustStanding(int delta, String reason, long day) {
        this.standingScore += delta;
        standingHistory.addFirst(new StandingEntry(delta, reason, day));
        while (standingHistory.size() > STANDING_HISTORY_CAP) {
            standingHistory.removeLast();
        }
    }

    public void recordWorkCompleted(long day) {
        if (lastWorkRewardDay != day) {
            lastWorkRewardDay = day;
            adjustStanding(VRConfig.get().standing.workDailyGain, "Completed daily work", day);
        }
    }

    public float getWorkSpeedMultiplier() {
        float mult = 1.0f;
        if (state == RelationshipState.WIDOWED) {
            mult -= (VRConfig.get().mourning.workSpeedDebuffPercent / 100.0f);
        }
        return Math.max(0.25f, mult);
    }

    public static boolean areAdultsAndNotRelated(VillagerEntity a, VillagerEntity b) {
        if (a.isBaby() || b.isBaby() || a.getUuid().equals(b.getUuid())) {
            return false;
        }
        // Soft-dependency hook into villagergender family tree when loaded
        if (VillagerRelations.HAS_VILLAGER_GENDER) {
            return !isFlaggedRelativeInGenderMod(a, b);
        }
        return true;
    }

    private static boolean isFlaggedRelativeInGenderMod(VillagerEntity a, VillagerEntity b) {
        // Placeholder reflection bridge matching villagergender-fabric-26_2 family-tree NBT keys
        return false;
    }

    // --- NBT Persistence (Sec. 2) ---

    public NbtCompound toNbt() {
        NbtCompound nbt = new NbtCompound();
        nbt.putInt("state", state.getOrdinalId());
        nbt.putInt("affection", affection);
        if (spouseUuid != null) nbt.putUuid("spouseUuid", spouseUuid);
        if (courtingUuid != null) nbt.putUuid("courtingUuid", courtingUuid);

        NbtList gifts = new NbtList();
        for (GiftEntry entry : giftLog) {
            NbtCompound g = new NbtCompound();
            g.putUuid("giver", entry.giver());
            g.putString("giverName", entry.giverName());
            g.putString("item", entry.itemId());
            g.putLong("day", entry.day());
            gifts.add(g);
        }
        nbt.put("giftLog", gifts);

        NbtList pairList = new NbtList();
        for (Map.Entry<UUID, Integer> e : pairAffection.entrySet()) {
            NbtCompound p = new NbtCompound();
            p.putUuid("uuid", e.getKey());
            p.putInt("value", e.getValue());
            pairList.add(p);
        }
        nbt.put("pairAffection", pairList);

        nbt.putLong("marriageDay", marriageDay);
        nbt.putInt("anniversaryCount", anniversaryCount);
        nbt.putInt("standingScore", standingScore);

        NbtList history = new NbtList();
        for (StandingEntry entry : standingHistory) {
            NbtCompound h = new NbtCompound();
            h.putInt("delta", entry.delta());
            h.putString("reason", entry.reason());
            h.putLong("day", entry.day());
            history.add(h);
        }
        nbt.put("standingHistory", history);

        nbt.putLong("widowedSince", widowedSince);
        nbt.putInt("mourningTicksRemaining", mourningTicksRemaining);
        nbt.putBoolean("isElder", isElder);
        nbt.putBoolean("isMayor", isMayor);
        nbt.putLong("lastInteractionDay", lastInteractionDay);
        nbt.putLong("lastWorkRewardDay", lastWorkRewardDay);
        nbt.putInt("daysIdle", daysIdle);
        nbt.putInt("daysLowAffection", daysLowAffection);
        nbt.putLong("totalTicksAlive", totalTicksAlive);
        return nbt;
    }

    public void fromNbt(NbtCompound nbt) {
        this.state = RelationshipState.fromOrdinal(nbt.getInt("state"));
        this.affection = nbt.getInt("affection");
        this.spouseUuid = nbt.containsUuid("spouseUuid") ? nbt.getUuid("spouseUuid") : null;
        this.courtingUuid = nbt.containsUuid("courtingUuid") ? nbt.getUuid("courtingUuid") : null;

        this.giftLog.clear();
        NbtList gifts = nbt.getList("giftLog", NbtElement.COMPOUND_TYPE);
        for (int i = 0; i < gifts.size(); i++) {
            NbtCompound g = gifts.getCompound(i);
            this.giftLog.addLast(new GiftEntry(
                    g.getUuid("giver"),
                    g.getString("giverName"),
                    g.getString("item"),
                    g.getLong("day")
            ));
        }

        this.pairAffection.clear();
        NbtList pairs = nbt.getList("pairAffection", NbtElement.COMPOUND_TYPE);
        for (int i = 0; i < pairs.size(); i++) {
            NbtCompound p = pairs.getCompound(i);
            this.pairAffection.put(p.getUuid("uuid"), p.getInt("value"));
        }

        this.marriageDay = nbt.getLong("marriageDay");
        this.anniversaryCount = nbt.getInt("anniversaryCount");
        this.standingScore = nbt.getInt("standingScore");

        this.standingHistory.clear();
        NbtList history = nbt.getList("standingHistory", NbtElement.COMPOUND_TYPE);
        for (int i = 0; i < history.size(); i++) {
            NbtCompound h = history.getCompound(i);
            this.standingHistory.addLast(new StandingEntry(
                    h.getInt("delta"),
                    h.getString("reason"),
                    h.getLong("day")
            ));
        }

        this.widowedSince = nbt.getLong("widowedSince");
        this.mourningTicksRemaining = nbt.getInt("mourningTicksRemaining");
        this.isElder = nbt.getBoolean("isElder");
        this.isMayor = nbt.getBoolean("isMayor");
        this.lastInteractionDay = nbt.getLong("lastInteractionDay");
        this.lastWorkRewardDay = nbt.getLong("lastWorkRewardDay");
        this.daysIdle = nbt.getInt("daysIdle");
        this.daysLowAffection = nbt.getInt("daysLowAffection");
        this.totalTicksAlive = nbt.getLong("totalTicksAlive");
    }

    // --- Getters & Helpers ---

    public RelationshipState getState() { return state; }
    public int getAffection() { return affection; }
    public void setAffection(int value) { this.affection = Math.max(0, Math.min(100, value)); }
    public UUID getSpouseUuid() { return spouseUuid; }
    public UUID getCourtingUuid() { return courtingUuid; }
    public long getMarriageDay() { return marriageDay; }
    public int getStandingScore() { return standingScore; }
    public long getWidowedSince() { return widowedSince; }
    public int getMourningTicksRemaining() { return mourningTicksRemaining; }
    public boolean isElder() { return isElder; }
    public void setElder(boolean elder) { this.isElder = elder; }
    public boolean isMayor() { return isMayor; }
    public void setMayor(boolean mayor) { this.isMayor = mayor; }
    public long getTotalTicksAlive() { return totalTicksAlive; }
    public BlockPos getProvisionalDoubleBedPos() { return provisionalDoubleBedPos; }
    public void setProvisionalDoubleBedPos(BlockPos pos) { this.provisionalDoubleBedPos = pos; }
    public BlockPos getLastGravePos() { return lastGravePos; }
    public List<GiftEntry> getGiftLog() { return List.copyOf(giftLog); }
    public List<StandingEntry> getStandingHistory() { return List.copyOf(standingHistory); }
}
