package com.yourname.villagerrelations.block;

import com.yourname.villagerrelations.registry.MRRegistries;
import net.minecraft.block.BlockState;
import net.minecraft.block.entity.BlockEntity;
import net.minecraft.util.math.BlockPos;

public class RegistryBoardBlockEntity extends BlockEntity {
    public RegistryBoardBlockEntity(BlockPos pos, BlockState state) {
        super(MRRegistries.REGISTRY_BOARD_BE, pos, state);
    }
}
