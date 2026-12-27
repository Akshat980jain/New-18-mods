package com.yourname.villagerrelations.mixin;

import com.yourname.villagerrelations.block.DoubleBedBlock;
import com.yourname.villagerrelations.data.RelationshipComponent;
import net.minecraft.block.BedBlock;
import net.minecraft.block.BlockState;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.passive.VillagerEntity;
import net.minecraft.util.math.BlockPos;
import net.minecraft.world.World;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Sets BED_DOUBLE_OCCUPANT TrackedData when a married villager rests on a DoubleBedBlock (Sec. 8.3 & Sec. 17).
 */
@Mixin(BedBlock.class)
public abstract class BedBlockMixin {
    @Inject(method = "onLandedUpon", at = @At("HEAD"))
    private void vr$checkDoubleBedPresence(World world, BlockState state, BlockPos pos,
                                           LivingEntity entity, float fallDistance, CallbackInfo ci) {
        if (!world.isClient && state.getBlock() instanceof DoubleBedBlock && entity instanceof VillagerEntity villager) {
            boolean hasSpouse = RelationshipComponent.get(villager).getSpouseUuid() != null;
            villager.getDataTracker().set(RelationshipComponent.BED_DOUBLE_OCCUPANT, hasSpouse);
        }
    }
}
