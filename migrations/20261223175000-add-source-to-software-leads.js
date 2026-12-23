"use strict";

/** Software leads can come from a call or an email. Phone is optional for email leads. */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("SoftwareLeads", "source", {
      type: Sequelize.ENUM("email", "call"),
      allowNull: false,
      defaultValue: "call",
    });
    await queryInterface.changeColumn("SoftwareLeads", "phone", {
      type: Sequelize.STRING(32),
      allowNull: true,
    });
    await queryInterface.addIndex("SoftwareLeads", ["source"]);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.query("UPDATE SoftwareLeads SET phone = '' WHERE phone IS NULL");
    await queryInterface.removeIndex("SoftwareLeads", ["source"]);
    await queryInterface.changeColumn("SoftwareLeads", "phone", {
      type: Sequelize.STRING(32),
      allowNull: false,
    });
    await queryInterface.removeColumn("SoftwareLeads", "source");
  },
};
