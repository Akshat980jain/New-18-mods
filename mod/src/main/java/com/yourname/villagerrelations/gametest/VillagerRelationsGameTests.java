package com.yourname.villagerrelations.gametest;

import com.yourname.villagerrelations.block.CradleBlock;
import com.yourname.villagerrelations.block.DoubleBedBlock;
import com.yourname.villagerrelations.config.VRConfig;
import com.yourname.villagerrelations.data.RelationshipComponent;
import com.yourname.villagerrelations.data.RelationshipState;
import com.yourname.villagerrelations.data.StandingLedger;
import com.yourname.villagerrelations.registry.MRRegistries;
import net.fabricmc.fabric.api.gametest.v1.FabricGameTest;
import net.minecraft.entity.EntityType;
import net.minecraft.entity.passive.VillagerEntity;
import net.minecraft.test.GameTest;
import net.minecraft.test.TestContext;
import net.minecraft.util.DyeColor;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.BlockPos;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Automated GameTest suite covering all 9 checks in Specification Sec. 21.1.
 */
public class VillagerRelationsGameTests implements FabricGameTest {

    @GameTest(templateName = EMPTY_STRUCTURE)
    public void testCourtshipViaRepeatedPoppies(TestContext ctx) {
        VillagerEntity a = ctx.spawnEntity(EntityType.VILLAGER, 1, 1, 1);
        VillagerEntity b = ctx.spawnEntity(EntityType.VILLAGER, 2, 1, 1);
        RelationshipComponent rcA = RelationshipComponent.get(a);
        for (int i = 0; i < 8; i++) {
            rcA.giveGift(a, b, b.getUuid(), "Partner", Identifier.of("minecraft:poppy"), i);
        }
        ctx.assertTrue(rcA.getState() == RelationshipState.COURTING, "Expected COURTING state after 8 poppies (+64)");
        ctx.complete();
    }

    @GameTest(templateName = EMPTY_STRUCTURE)
    public void testAffectionDecayAfterInactivity(TestContext ctx) {
        VillagerEntity a = ctx.spawnEntity(EntityType.VILLAGER, 1, 1, 1);
        VillagerEntity b = ctx.spawnEntity(EntityType.VILLAGER, 2, 1, 1);
        RelationshipComponent rcA = RelationshipComponent.get(a);
        rcA.giveGift(a, b, b.getUuid(), "Partner", Identifier.of("minecraft:netherite_scrap"), 0);
        rcA.giveGift(a, b, b.getUuid(), "Partner", Identifier.of("minecraft:netherite_scrap"), 0);
        int before = rcA.getAffection();
        rcA.tickDaily(a, ctx.getWorld(), VRConfig.get().affection.inactivityDaysBeforeDecay + 1);
        ctx.assertTrue(rcA.getAffection() < before, "Expected affection decay after inactivity window");
        ctx.complete();
    }

    @GameTest(templateName = EMPTY_STRUCTURE)
    public void testCeremonyMarriesBothParties(TestContext ctx) {
        VillagerEntity a = ctx.spawnEntity(EntityType.VILLAGER, 1, 1, 1);
        VillagerEntity b = ctx.spawnEntity(EntityType.VILLAGER, 2, 1, 1);
        RelationshipComponent.marry(a, b, 10, 2, null);
        ctx.assertTrue(RelationshipComponent.get(a).getState() == RelationshipState.MARRIED, "A must be MARRIED");
        ctx.assertTrue(b.getUuid().equals(RelationshipComponent.get(a).getSpouseUuid()), "A spouse must be B");
        ctx.assertTrue(a.getUuid().equals(RelationshipComponent.get(b).getSpouseUuid()), "B spouse must be A");
        ctx.complete();
    }

    @GameTest(templateName = EMPTY_STRUCTURE)
    public void testDivorceClearsSpousesAndResetsAffection(TestContext ctx) {
        VillagerEntity a = ctx.spawnEntity(EntityType.VILLAGER, 1, 1, 1);
        VillagerEntity b = ctx.spawnEntity(EntityType.VILLAGER, 2, 1, 1);
        RelationshipComponent.marry(a, b, 10, 0, null);
        RelationshipComponent.divorce(a, b, 12, "Test");
        ctx.assertTrue(RelationshipComponent.get(a).getSpouseUuid() == null, "A spouse must be cleared");
        ctx.assertTrue(RelationshipComponent.get(b).getSpouseUuid() == null, "B spouse must be cleared");
        ctx.assertTrue(RelationshipComponent.get(a).getAffection() == 0, "Affection must reset to 0");
        ctx.complete();
    }

    @GameTest(templateName = EMPTY_STRUCTURE)
    public void testSpouseDeathTriggersWidowedAndRecovers(TestContext ctx) {
        VillagerEntity a = ctx.spawnEntity(EntityType.VILLAGER, 1, 1, 1);
        VillagerEntity b = ctx.spawnEntity(EntityType.VILLAGER, 2, 1, 1);
        RelationshipComponent.marry(a, b, 5, 0, null);
        RelationshipComponent.get(a).onSpouseDied(a, 6, b.getBlockPos());
        ctx.assertTrue(RelationshipComponent.get(a).getState() == RelationshipState.WIDOWED, "Must enter WIDOWED");
        RelationshipComponent.get(a).tickDaily(a, ctx.getWorld(), 7);
        ctx.assertTrue(RelationshipComponent.get(a).getState() == RelationshipState.SINGLE, "Must recover to SINGLE");
        ctx.complete();
    }

    @GameTest(templateName = EMPTY_STRUCTURE)
    public void testDoubleBedOnlyAllowsMarriedPair(TestContext ctx) {
        VillagerEntity a = ctx.spawnEntity(EntityType.VILLAGER, 1, 1, 1);
        VillagerEntity b = ctx.spawnEntity(EntityType.VILLAGER, 2, 1, 1);
        DoubleBedBlock bed = (DoubleBedBlock) MRRegistries.DOUBLE_BEDS.get(DyeColor.RED);
        ctx.assertTrue(!bed.canSleepTwo(a, b), "Unmarried villagers must not share double bed");
        RelationshipComponent.marry(a, b, 1, 0, null);
        ctx.assertTrue(bed.canSleepTwo(a, b), "Married pair must share double bed");
        ctx.complete();
    }

    @GameTest(templateName = EMPTY_STRUCTURE)
    public void testCradleDetectsFamilyHome(TestContext ctx) {
        BlockPos bedPos = new BlockPos(2, 1, 2);
        BlockPos cradlePos = new BlockPos(4, 1, 2);
        ctx.setBlockState(bedPos, MRRegistries.DOUBLE_BEDS.get(DyeColor.WHITE).getDefaultState());
        ctx.setBlockState(cradlePos, MRRegistries.CRADLE.getDefaultState());
        ctx.assertTrue(CradleBlock.isPartOfFamilyHome(ctx.getWorld(), ctx.getAbsolutePos(cradlePos)),
                "Cradle within 8x8x4 of DoubleBed must detect as Family Home");
        ctx.complete();
    }

    @GameTest(templateName = EMPTY_STRUCTURE)
    public void testStandingDeltasApplyCorrectly(TestContext ctx) {
        VillagerEntity a = ctx.spawnEntity(EntityType.VILLAGER, 1, 1, 1);
        VillagerEntity b = ctx.spawnEntity(EntityType.VILLAGER, 2, 1, 1);
        RelationshipComponent.marry(a, b, 1, 0, null);
        ctx.assertTrue(RelationshipComponent.get(a).getStandingScore() == VRConfig.get().standing.marriageBonus,
                "Marriage standing bonus mismatch");
        RelationshipComponent.divorce(a, b, 2, "Check");
        int expected = VRConfig.get().standing.marriageBonus - VRConfig.get().divorce.standingPenalty;
        ctx.assertTrue(RelationshipComponent.get(a).getStandingScore() == expected, "Divorce penalty mismatch");
        ctx.complete();
    }

    @GameTest(templateName = EMPTY_STRUCTURE)
    public void testMayorElectionIsDeterministic(TestContext ctx) {
        VillagerEntity a = ctx.spawnEntity(EntityType.VILLAGER, 1, 1, 1);
        VillagerEntity b = ctx.spawnEntity(EntityType.VILLAGER, 2, 1, 1);
        RelationshipComponent.get(a).adjustStanding(30, "Seed", 1);
        RelationshipComponent.get(b).adjustStanding(50, "Seed", 1);
        StandingLedger ledger = new StandingLedger();
        Optional<UUID> winner = ledger.resolveElection(List.of(a, b), null);
        ctx.assertTrue(winner.isPresent() && winner.get().equals(b.getUuid()),
                "Highest standing candidate must deterministically win");
        ctx.complete();
    }
}
