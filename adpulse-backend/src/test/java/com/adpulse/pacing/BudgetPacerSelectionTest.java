package com.adpulse.pacing;

import com.adpulse.TestcontainersConfiguration;
import com.adpulse.pacing.service.BudgetPacer;
import com.adpulse.pacing.service.RowLockBudgetPacer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * The whole before/after pacing comparison depends on
 * adpulse.pacing.strategy actually selecting a different bean -- this
 * proves the row-lock side of that switch works.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {"adpulse.pacing.strategy=row-lock"})
class BudgetPacerSelectionTest {

    @Autowired
    private BudgetPacer budgetPacer;

    @Test
    void rowLockStrategySelectsRowLockBudgetPacer() {
        assertThat(budgetPacer).isInstanceOf(RowLockBudgetPacer.class);
    }
}
