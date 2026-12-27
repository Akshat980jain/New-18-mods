package com.yourname.villagerrelations.data;

import com.yourname.villagerrelations.config.VRConfig;
import com.yourname.villagerrelations.registry.MRRegistries;
import net.minecraft.entity.passive.VillagerEntity;
import net.minecraft.nbt.NbtCompound;
import net.minecraft.nbt.NbtElement;
import net.minecraft.nbt.NbtList;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.math.BlockPos;
import net.minecraft.world.PersistentState;

import java.util.*;

/**
 * Village-wide reputation ledger, resident directory cache, Elder tracker,
 * and deterministic Mayor Election controller (Sec. 2, Sec. 11, Sec. 12).
 */
public class StandingLedger extends PersistentState {
    public record RegistryEntry(
            UUID uuid,
            String name,
            int ageDays,
            String profession,
            RelationshipState maritalStatus,
            int standingScore,
            boolean isElder,
            boolean isMayor
    ) {}

    private String villageId = "default";
    private final List<UUID> residents = new ArrayList<>();
    private UUID mayorUuid = null;
    private UUID elderUuid = null;
    private int electionCooldown = 0;
    private int votingTicksRemaining = 0;
    private int decreeCooldown = 0;
    private String activeDecree = "";
    private final List<RegistryEntry> registryEntries = new ArrayList<>();

    public static StandingLedger forVillage(ServerWorld world, BlockPos bellPos) {
        String id = "village_" + (bellPos.getX() >> 6) + "_" + (bellPos.getZ() >> 6);
        StandingLedger ledger = world.getPersistentStateManager().getOrCreate(
                new Type<>(StandingLedger::new, (nbt, lookup) -> StandingLedger.fromNbt(nbt), null),
                "villagerrelations_" + id
        );
        ledger.villageId = id;
        return ledger;
    }

    public void rebuildEntries(List<VillagerEntity> nearbyVillagers) {
        residents.clear();
        registryEntries.clear();

        VillagerEntity oldestEligible = null;
        int elderMin = VRConfig.get().standing.minStandingForElder;

        for (VillagerEntity v : nearbyVillagers) {
            RelationshipComponent rc = RelationshipComponent.get(v);
            residents.add(v.getUuid());

            boolean wasElder = rc.isElder();
            rc.setElder(false);
            rc.setMayor(v.getUuid().equals(mayorUuid));

            if (!v.isBaby() && rc.getStandingScore() >= elderMin) {
                if (oldestEligible == null || rc.getTotalTicksAlive() > RelationshipComponent.get(oldestEligible).getTotalTicksAlive()) {
                    oldestEligible = v;
                }
            }
            if (wasElder) {
                rc.syncToTracker(v);
            }
        }

        elderUuid = oldestEligible != null ? oldestEligible.getUuid() : null;
        if (oldestEligible != null) {
            RelationshipComponent rc = RelationshipComponent.get(oldestEligible);
            rc.setElder(true);
            rc.syncToTracker(oldestEligible);
        }

        for (VillagerEntity v : nearbyVillagers) {
            RelationshipComponent rc = RelationshipComponent.get(v);
            String name = v.hasCustomName() && v.getCustomName() != null
                    ? v.getCustomName().getString()
                    : "Villager " + v.getUuidAsString().substring(0, 4);
            registryEntries.add(new RegistryEntry(
                    v.getUuid(),
                    name,
                    (int) (rc.getTotalTicksAlive() / 24000L),
                    v.getVillagerData().getProfession().id(),
                    rc.getState(),
                    rc.getStandingScore(),
                    v.getUuid().equals(elderUuid),
                    v.getUuid().equals(mayorUuid)
            ));
        }
        markDirty();
    }

    public boolean startElection(List<VillagerEntity> nearbyVillagers) {
        if (electionCooldown > 0 || votingTicksRemaining > 0) {
            return false;
        }
        int minStanding = VRConfig.get().elections.minStandingToRun;
        boolean anyCandidate = nearbyVillagers.stream()
                .anyMatch(v -> !v.isBaby() && RelationshipComponent.get(v).getStandingScore() >= minStanding);
        if (!anyCandidate) {
            return false;
        }
        votingTicksRemaining = VRConfig.get().elections.votingWindowTicks;
        markDirty();
        return true;
    }

    /**
     * Deterministic election resolution: highest standing among eligible candidates,
     * tie-broken lexicographically by UUID (Sec. 12.2 & Sec. 21.1).
     */
    public Optional<UUID> resolveElection(List<VillagerEntity> nearbyVillagers, ServerPlayerEntity initiator) {
        int minStanding = VRConfig.get().elections.minStandingToRun;
        List<VillagerEntity> candidates = nearbyVillagers.stream()
                .filter(v -> !v.isBaby() && RelationshipComponent.get(v).getStandingScore() >= minStanding)
                .sorted(Comparator
                        .comparingInt((VillagerEntity v) -> RelationshipComponent.get(v).getStandingScore()).reversed()
                        .thenComparing(v -> v.getUuid().toString()))
                .toList();

        if (candidates.isEmpty()) {
            return Optional.empty();
        }
        UUID winner = candidates.getFirst().getUuid();
        this.mayorUuid = winner;
        this.votingTicksRemaining = 0;
        this.electionCooldown = VRConfig.get().elections.mayorDecreeCooldownTicks;

        for (VillagerEntity v : nearbyVillagers) {
            RelationshipComponent rc = RelationshipComponent.get(v);
            rc.setMayor(v.getUuid().equals(winner));
            rc.syncToTracker(v);
        }
        if (initiator != null) {
            MRRegistries.MAYOR_ELECTED_CRITERION.trigger(initiator);
        }
        markDirty();
        return Optional.of(winner);
    }

    public boolean issueDecree(String decreeName) {
        if (mayorUuid == null || decreeCooldown > 0) {
            return false;
        }
        this.activeDecree = decreeName;
        this.decreeCooldown = VRConfig.get().elections.mayorDecreeCooldownTicks;
        markDirty();
        return true;
    }

    @Override
    public NbtCompound writeNbt(NbtCompound nbt, net.minecraft.registry.RegistryWrapper.WrapperLookup registryLookup) {
        nbt.putString("villageId", villageId);
        if (mayorUuid != null) nbt.putUuid("mayorUuid", mayorUuid);
        if (elderUuid != null) nbt.putUuid("elderUuid", elderUuid);
        nbt.putInt("electionCooldown", electionCooldown);
        nbt.putInt("votingTicksRemaining", votingTicksRemaining);
        nbt.putInt("decreeCooldown", decreeCooldown);
        nbt.putString("activeDecree", activeDecree);

        NbtList resList = new NbtList();
        for (UUID u : residents) {
            NbtCompound c = new NbtCompound();
            c.putUuid("uuid", u);
            resList.add(c);
        }
        nbt.put("residents", resList);
        return nbt;
    }

    public static StandingLedger fromNbt(NbtCompound nbt) {
        StandingLedger ledger = new StandingLedger();
        ledger.villageId = nbt.getString("villageId");
        ledger.mayorUuid = nbt.containsUuid("mayorUuid") ? nbt.getUuid("mayorUuid") : null;
        ledger.elderUuid = nbt.containsUuid("elderUuid") ? nbt.getUuid("elderUuid") : null;
        ledger.electionCooldown = nbt.getInt("electionCooldown");
        ledger.votingTicksRemaining = nbt.getInt("votingTicksRemaining");
        ledger.decreeCooldown = nbt.getInt("decreeCooldown");
        ledger.activeDecree = nbt.getString("activeDecree");

        NbtList resList = nbt.getList("residents", NbtElement.COMPOUND_TYPE);
        for (int i = 0; i < resList.size(); i++) {
            ledger.residents.add(resList.getCompound(i).getUuid("uuid"));
        }
        return ledger;
    }

    public String getVillageId() { return villageId; }
    public UUID getMayorUuid() { return mayorUuid; }
    public UUID getElderUuid() { return elderUuid; }
    public int getElectionCooldown() { return electionCooldown; }
    public int getVotingTicksRemaining() { return votingTicksRemaining; }
    public String getActiveDecree() { return activeDecree; }
    public List<RegistryEntry> getRegistryEntries() { return List.copyOf(registryEntries); }
}
