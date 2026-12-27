package com.yourname.villagerrelations.profession;

import com.yourname.villagerrelations.registry.MRRegistries;
import net.minecraft.entity.passive.VillagerEntity;
import net.minecraft.village.VillagerProfession;

/**
 * Helper utilities for the Officiant (Wedding Priest) profession (Sec. 4.1).
 */
public final class OfficiantProfession {
    private OfficiantProfession() {}

    public static VillagerProfession get() {
        return MRRegistries.OFFICIANT;
    }

    public static boolean isOfficiant(VillagerEntity villager) {
        return villager.getVillagerData().getProfession() == MRRegistries.OFFICIANT;
    }
}
