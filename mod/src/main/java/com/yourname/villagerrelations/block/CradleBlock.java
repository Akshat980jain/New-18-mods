package com.yourname.villagerrelations.block;

import com.mojang.serialization.MapCodec;
import net.minecraft.block.BlockRenderType;
import net.minecraft.block.BlockState;
import net.minecraft.block.BlockWithEntity;
import net.minecraft.block.ShapeContext;
import net.minecraft.block.entity.BlockEntity;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Box;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.util.shape.VoxelShapes;
import net.minecraft.world.BlockView;
import net.minecraft.world.World;

/**
 * Nursery Crib / Cradle block anchoring newborn villagers in a family home (Sec. 9).
 */
public class CradleBlock extends BlockWithEntity {
    public static final MapCodec<CradleBlock> CODEC = createCodec(CradleBlock::new);
    private static final VoxelShape SHAPE = VoxelShapes.cuboid(0.125, 0.0, 0.0625, 0.875, 0.6875, 0.9375);

    public CradleBlock(Settings settings) {
        super(settings);
    }

    @Override
    protected MapCodec<? extends BlockWithEntity> getCodec() {
        return CODEC;
    }

    @Override
    public BlockRenderType getRenderType(BlockState state) {
        return BlockRenderType.MODEL;
    }

    @Override
    public VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
        return SHAPE;
    }

    @Override
    public BlockEntity createBlockEntity(BlockPos pos, BlockState state) {
        return new CradleBlockEntity(pos, state);
    }

    /**
     * Detects whether a DoubleBedBlock exists within an 8x8x4 family-home bounding box (Sec. 9.2).
     */
    public static boolean isPartOfFamilyHome(World world, BlockPos cradlePos) {
        Box box = new Box(cradlePos).expand(4.0, 2.0, 4.0);
        for (int x = (int) box.minX; x <= (int) box.maxX; x++) {
            for (int y = (int) box.minY; y <= (int) box.maxY; y++) {
                for (int z = (int) box.minZ; z <= (int) box.maxZ; z++) {
                    if (world.getBlockState(new BlockPos(x, y, z)).getBlock() instanceof DoubleBedBlock) {
                        return true;
                    }
                }
            }
        }
        return false;
    }
}
