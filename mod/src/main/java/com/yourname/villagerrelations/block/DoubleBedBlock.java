package com.yourname.villagerrelations.block;

import com.yourname.villagerrelations.data.RelationshipComponent;
import net.minecraft.block.BedBlock;
import net.minecraft.block.BlockState;
import net.minecraft.block.ShapeContext;
import net.minecraft.entity.passive.VillagerEntity;
import net.minecraft.util.DyeColor;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.util.shape.VoxelShapes;
import net.minecraft.world.BlockView;

import java.util.UUID;

/**
 * Full-width Double Bed block supporting shared sleeping by a confirmed married pair
 * and provisional home-point claiming (Specification Sec. 8).
 */
public class DoubleBedBlock extends BedBlock {
    private static final VoxelShape DOUBLE_SHAPE = VoxelShapes.cuboid(0.0, 0.0, 0.0, 1.0, 0.625, 1.0);

    public DoubleBedBlock(DyeColor color, Settings settings) {
        super(color, settings);
    }

    @Override
    public VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
        return DOUBLE_SHAPE;
    }

    /**
     * Checks whether two villagers may share this DoubleBedBlock simultaneously (Sec. 8.1).
     */
    public boolean canSleepTwo(VillagerEntity a, VillagerEntity b) {
        UUID spouseOfA = RelationshipComponent.get(a).getSpouseUuid();
        UUID spouseOfB = RelationshipComponent.get(b).getSpouseUuid();
        return spouseOfA != null && spouseOfA.equals(b.getUuid())
                && spouseOfB != null && spouseOfB.equals(a.getUuid());
    }

    /**
     * Provisional claim helper to avoid softlocking when a spouse is still pathing in (Sec. 8.2).
     */
    public static boolean canClaimHome(VillagerEntity claimant, VillagerEntity currentOwner) {
        if (currentOwner == null) return true;
        if (currentOwner.getUuid().equals(claimant.getUuid())) return true;
        UUID spouse = RelationshipComponent.get(currentOwner).getSpouseUuid();
        return spouse != null && spouse.equals(claimant.getUuid());
    }
}
